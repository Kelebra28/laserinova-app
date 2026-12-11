export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { monthByNumber } from '@/lib/periods';
import { prisma } from "@/lib/prisma";
import { generateMonthlyReportPDF } from "@/lib/pdf";
import { guardApi } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  const denied = await guardApi();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const month = parseInt(searchParams.get("month") || "");
  const year = parseInt(searchParams.get("year") || "");
  const tab = searchParams.get("tab") || "finanzas";

  if (!month || !year) {
    return NextResponse.json({ error: "Month and year are required" }, { status: 400 });
  }

  try {
    // Mes completo en hora de CDMX (antes se quedaba fuera el último día).
    const { start: startDate, end: endDate } = monthByNumber(year, month);

    const quotes = await prisma.quote.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        client: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const pdfBuffer = await generateMonthlyReportPDF(quotes, month, year, tab);

    return new NextResponse(pdfBuffer as any, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="reporte_${tab}_${month}_${year}.pdf"`,
      },
    });
  } catch (error) {
    console.error("Error generating monthly report:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
