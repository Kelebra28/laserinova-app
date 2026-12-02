import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "@/lib/prisma";
import { calculateConcept, GlobalCosts, pickProductPricing, resolveProductUnitPrice, modelCostKey } from "@/lib/calculations";
import { getModelMaxCostMap, getProductPricingGlobals } from "@/lib/product-pricing";
import { findCatalogProduct } from "@/lib/product-match";
import { ChalanEstimateInput, ChalanContext, getChalanPrompt } from "./prompt";
import { getWorkshopRulesFromPinecone } from "./knowledge-base";

export interface ChalanExecutionResult {
  cleanEstimate: string;
  estimatedTimeMin: number | string;
  quotePayload: string;
  adminAlertMsg: string;
  /**
   * Precio calculado con la fórmula del CRM. Solo viene cuando el cálculo es confiable (material
   * del catálogo con precio y tiempo de máquina estimado): con esto se arma el borrador automático.
   */
  pricing?: ChalanPricing;
}

export interface ChalanPricing {
  materialName: string;
  tipo: "CORTE" | "GRABADO";
  quantity: number;
  widthCm: number;
  heightCm: number;
  timeMinPerPiece: number;
  /** Sin archivo del cliente: solo material (rectángulo completo + merma) con margen; falta sumar corte/grabado. */
  materialOnly?: boolean;
  /** Precio de venta sin IVA por todas las piezas. */
  subtotal: number;
  /** Costo real (material + máquina) de todas las piezas. */
  realCost: number;
  marginPct: number;
  ivaPct: number;
}

const money = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Mismos defaults que usa el CRM al cotizar (quote.service / página de nueva cotización). */
function buildGlobals(configs: { key: string; value: number }[]): GlobalCosts {
  const g: Record<string, number> = {};
  configs.forEach((c) => { g[c.key] = c.value; });
  return {
    costo_minuto_mayoreo: g["costo_minuto_mayoreo"] || 8.5,
    costo_minuto_menudeo: g["costo_minuto_menudeo"] || 10,
    porcentaje_iva: g["porcentaje_iva"] || 16,
    factor_guarda_default: g["factor_guarda_default"] || 1.2,
    margen_default: g["margen_default"] || 50,
    factor_produccion_default: g["factor_produccion_default"] || 3,
    precio_tubo: g["precio_tubo"] || 250000,
    vida_util_tubo: g["vida_util_tubo"] || 6000,
    factor_miedo: g["factor_miedo"] || 2,
    porcentaje_transporte_material: g["porcentaje_transporte_material"] || 20,
    porcentaje_merma_corte: g["porcentaje_merma_corte"] || 20,
    ...pickProductPricing(g),
  };
}

/** Busca en el catálogo el producto pedido y su precio para esa cantidad. Si algo falla, se cotiza a mano. */
async function findRequestedProduct(input: ChalanEstimateInput) {
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      select: { id: true, name: true, model: true, sku: true, color: true, provider: true, unitPrice: true, unitCost: true },
    });
    const product = findCatalogProduct(products, `${input.material} ${input.project_name}`, input.descripcion_concepto);
    if (!product) return null;
    const [globals, maxCosts] = await Promise.all([getProductPricingGlobals(), getModelMaxCostMap()]);
    const { unitPrice } = resolveProductUnitPrice(product, Math.max(1, input.cantidad || 1), globals, maxCosts[modelCostKey(product)]);
    return unitPrice > 0 ? { id: product.id, name: product.name, unitPrice } : null;
  } catch (err) {
    console.error("[El Chalán] Error buscando el producto en el catálogo:", err);
    return null;
  }
}

export async function executeChalanEstimate(
  input: ChalanEstimateInput,
  contact: { id: string; name?: string | null; phone: string },
  genAI: GoogleGenerativeAI
): Promise<ChalanExecutionResult> {
  // 1. Catálogo real de materiales y configuración de costos. Los productos NO van al modelo (eran miles
  // y no los usa): el producto de reventa lo busca el código en findRequestedProduct.
  let materialListContext = "";
  let materials: Awaited<ReturnType<typeof prisma.material.findMany>> = [];
  let globals: GlobalCosts = buildGlobals([]);

  try {
    materials = await prisma.material.findMany({ orderBy: { name: "asc" } });
    // El id del prompt es la posición en esta lista: así el modelo no puede inventar nombres.
    materialListContext = materials
      .map((m, i) => `${i} | ${m.name.trim()} | ${m.thickness ? `${m.thickness} mm` : "s/e"}`)
      .join("\n");

    const costConfigs = await prisma.costConfiguration.findMany({ where: { active: true } });
    globals = buildGlobals(costConfigs);
  } catch (err) {
    console.error("[El Chalán] Error obteniendo materiales y costos de base de datos:", err);
  }

  const context: ChalanContext = { materialListContext };

  // 2. Reglas específicas de taller desde Pinecone para este material y proyecto
  const searchKeywords = `${input.project_name} ${input.material} ${input.grosor || ""}`;
  const workshopRules = await getWorkshopRulesFromPinecone(searchKeywords, genAI);

  // 3. Prompt: el modelo solo elige material y estima tiempo por pieza
  const prompt = getChalanPrompt(input, context, workshopRules);

  // 4. Invocar a Gemini
  let rawText = "";
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });
    const result = await model.generateContent(prompt);
    rawText = result.response.text().trim();

    if (result.response.usageMetadata) {
      const inputTokens = result.response.usageMetadata.promptTokenCount || 0;
      const outputTokens = result.response.usageMetadata.candidatesTokenCount || 0;
      const estimatedCost = (inputTokens * 0.075) / 1000000 + (outputTokens * 0.3) / 1000000;

      await prisma.aiUsageLog.create({
        data: {
          agentName: "El Chalán",
          contactId: contact.id,
          inputTokens,
          outputTokens,
          totalTokens: inputTokens + outputTokens,
          estimatedCost,
        },
      });
    }
  } catch (error) {
    console.error("[El Chalán] Error al generar estimación con Gemini:", error);
  }

  // 5. Separar la nota técnica del JSON
  let note = rawText;
  let parsed: { materialId?: number | string | null; estimatedTimeMin?: number | string } = {};
  if (rawText.includes("||JSON||")) {
    const parts = rawText.split("||JSON||");
    note = parts[0].trim();
    try {
      if (parts[1]) parsed = JSON.parse(parts[1].trim().replace(/^```(?:json)?|```$/g, "").trim());
    } catch (e) {
      console.error("[El Chalán] Error parseando JSON técnico:", e);
    }
  }

  const timeNum = Number(parsed.estimatedTimeMin);
  const estimatedTimeMin: number | string = Number.isFinite(timeNum) && timeNum > 0 ? timeNum : "";

  const materialIdx = parsed.materialId === null || parsed.materialId === undefined || parsed.materialId === "" ? NaN : Number(parsed.materialId);
  const material = Number.isInteger(materialIdx) ? materials[materialIdx] : undefined;

  // 6. Costos con la fórmula del CRM (determinista), solo para corte/grabado
  const tipo = input.tipo_concepto === "REVENTA" ? "RESALE" : (input.tipo_concepto || "CORTE");
  // Sin archivo del cliente (o sin tiempo estimado) solo se cotiza el material: corte y grabado son por
  // tiempo y dependen del archivo, así que el administrador los suma cuando llegue.
  const materialOnly = !input.archivo_recibido || !estimatedTimeMin;
  const canCalculate = (tipo === "CORTE" || tipo === "GRABADO") && !!material
    && input.ancho_cm > 0 && input.alto_cm > 0 && input.cantidad > 0;

  const lines: string[] = [];
  if (note) lines.push(note);
  let pricing: ChalanPricing | undefined;

  // Producto de catálogo: el precio sale del catálogo. No arma borrador automático porque falta sumar el grabado.
  const catalogProduct = tipo === "RESALE" ? await findRequestedProduct(input) : null;

  if (catalogProduct) {
    const qty = Math.max(1, Math.round(input.cantidad || 1));
    lines.push(
      "",
      `Producto del catálogo: ${catalogProduct.name} (revisa el color)`,
      `Precio del producto: ${qty} pzas × ${money(catalogProduct.unitPrice)} = ${money(qty * catalogProduct.unitPrice)}`,
      "⚠️ Es solo el producto: suma el grabado o la impresión.",
    );
  } else if (canCalculate && material) {
    const r = calculateConcept({
      type: tipo as "CORTE" | "GRABADO",
      quantity: input.cantidad,
      material: {
        length: material.length,
        width: material.width,
        sheetPrice: material.sheetPrice,
        guardPercentage: material.guardPercentage,
        pricePerCm2: material.pricePerCm2,
      },
      partWidth: input.ancho_cm,
      partHeight: input.alto_cm,
      timeMin: materialOnly ? 0 : Number(estimatedTimeMin),
    }, globals);

    const sinPrecioMaterial = r.materialCost === 0;
    if (!sinPrecioMaterial && r.suggestedPrice > 0) {
      pricing = {
        materialName: material.name.trim(),
        tipo: tipo as "CORTE" | "GRABADO",
        quantity: input.cantidad,
        widthCm: input.ancho_cm,
        heightCm: input.alto_cm,
        timeMinPerPiece: materialOnly ? 0 : Number(estimatedTimeMin),
        materialOnly,
        subtotal: r.suggestedPrice,
        realCost: r.realCost,
        marginPct: globals.margen_default,
        ivaPct: globals.porcentaje_iva,
      };
    }
    lines.push(
      "",
      materialOnly ? "⚠️ SOLO MATERIAL: sin archivo del cliente no se calculó corte/grabado (son por tiempo). Súmalo cuando llegue el archivo." : "",
      `Material: ${material.name.trim()}`,
      `Rectángulo por pieza: ${input.ancho_cm} × ${input.alto_cm} cm = ${(input.ancho_cm * input.alto_cm).toLocaleString("es-MX")} cm² x ${input.cantidad} pzas`,
      ...(materialOnly
        ? [`Tiempo de máquina sugerido (no incluido): ${estimatedTimeMin || "sin estimar"} min por pieza`]
        : [`Tiempo de máquina: ${estimatedTimeMin} min por pieza (${(Number(estimatedTimeMin) * input.cantidad).toLocaleString("es-MX")} min en total)`]),
      `Costo de material (rectángulo con transporte y merma): ${money(r.materialCost)}${sinPrecioMaterial ? " ⚠️ este material no tiene precio de lámina en el catálogo" : ""}`,
      ...(materialOnly ? [] : [`Costo de producción (máquina): ${money(r.productionCost)}`]),
      `Costo real total: ${money(r.realCost)}`,
      `Precio de referencia menudeo${materialOnly ? " (solo material)" : ""} (margen ${globals.margen_default}%, sin IVA): ${money(r.suggestedPrice)}`,
    );
  } else {
    lines.push(
      "",
      tipo !== "CORTE" && tipo !== "GRABADO"
        ? `Concepto tipo ${tipo}: no hay cálculo automático, hay que cotizarlo a mano.`
        : !material
          ? "No pude identificar el material en el catálogo: hay que elegirlo y cotizar a mano."
          : "No pude calcular el material: hay que cotizar a mano.",
    );
    if (estimatedTimeMin) lines.push(`Tiempo de máquina estimado: ${estimatedTimeMin} min por pieza`);
  }

  const cleanEstimate = lines.join("\n").trim() || "No se pudo calcular el estimado.";

  // 7. Payload para el CRM (botón de creación de cotización).
  // Si el Chalán identificó el material, se manda su nombre exacto para que el formulario lo encuentre.
  const fullMaterialName = material ? material.name.trim() : (input.grosor ? `${input.material} ${input.grosor}` : input.material);
  const quoteData = {
    project: input.project_name,
    material: fullMaterialName,
    width: input.ancho_cm,
    height: input.alto_cm,
    qty: input.cantidad,
    estimatedTimeMin: estimatedTimeMin,
    name: input.nombre_cliente || "",
    email: input.correo_cliente || "",
    type: tipo,
    description: input.descripcion_concepto || "",
    productId: catalogProduct?.id || "",
  };
  const quotePayload = `|||${encodeURIComponent(JSON.stringify(quoteData))}|||`;

  // 8. Alerta de WhatsApp para el administrador
  const adminAlertMsg = `🚨 *Nueva Solicitud de Cotización* 🚨
Cliente: ${contact.name || contact.phone} (${contact.phone})
Proyecto: ${input.project_name}
Material: ${input.material}
Grosor: ${input.grosor || "N/A"}
Ancho: ${input.ancho_cm} cm
Alto: ${input.alto_cm} cm
Cantidad: ${input.cantidad}
Diseño: ${input.diseno_incluido ? "Sí" : "No"}

🤖 *Estimación Previa del Chalán:*
${cleanEstimate}

_Para responder, busca este cliente en el CRM o comunícate con él directamente._`;

  return {
    cleanEstimate,
    estimatedTimeMin,
    quotePayload,
    adminAlertMsg,
    pricing,
  };
}

/**
 * Recalcula el precio de un trabajo ya estimado con otra cantidad, sin volver a llamar al modelo:
 * mismo material y mismo tiempo de máquina por pieza que la estimación original, así el precio
 * por pieza solo cambia por la fórmula del CRM y no por una nueva estimación.
 * Devuelve null si no se puede calcular con confianza (el llamador avisa al equipo).
 */
export async function repriceChalanEstimate(p: {
  materialName: string;
  tipo: string;
  widthCm: number;
  heightCm: number;
  timeMinPerPiece: number;
  quantity: number;
}): Promise<ChalanPricing | null> {
  if ((p.tipo !== "CORTE" && p.tipo !== "GRABADO") || !(p.timeMinPerPiece > 0) || !(p.quantity > 0) || !(p.widthCm > 0) || !(p.heightCm > 0)) return null;
  const [materials, costConfigs] = await Promise.all([
    prisma.material.findMany(),
    prisma.costConfiguration.findMany({ where: { active: true } }),
  ]);
  const material = materials.find((m) => m.name.trim() === p.materialName.trim());
  if (!material) return null;
  const globals = buildGlobals(costConfigs);
  const r = calculateConcept({
    type: p.tipo,
    quantity: p.quantity,
    material: {
      length: material.length,
      width: material.width,
      sheetPrice: material.sheetPrice,
      guardPercentage: material.guardPercentage,
      pricePerCm2: material.pricePerCm2,
    },
    partWidth: p.widthCm,
    partHeight: p.heightCm,
    timeMin: p.timeMinPerPiece,
  }, globals);
  if (r.materialCost === 0 || !(r.suggestedPrice > 0)) return null;
  return {
    materialName: material.name.trim(),
    tipo: p.tipo,
    quantity: p.quantity,
    widthCm: p.widthCm,
    heightCm: p.heightCm,
    timeMinPerPiece: p.timeMinPerPiece,
    subtotal: r.suggestedPrice,
    realCost: r.realCost,
    marginPct: globals.margen_default,
    ivaPct: globals.porcentaje_iva,
  };
}
