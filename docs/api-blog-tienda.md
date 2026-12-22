# API del blog para la tienda

Solo lectura, de servidor a servidor. El CRM es la fuente; la tienda lee y pinta.

## Conexión

- Base: `https://app.laserinova.com/api/public/v1`
- Encabezado: `Authorization: Bearer <PUBLIC_API_KEY>`, la misma llave del catálogo.
- La llave vive solo en el servidor de la tienda. Nunca en el navegador ni en git.

## Endpoints

### `GET /posts?page=1&limit=60`

Solo publicados, del más nuevo al más viejo. `limit` máximo: 100.

```json
{
  "posts": [
    {
      "slug": "tiempos-produccion-promocionales",
      "title": "¿Con cuánta anticipación pedir promocionales?",
      "excerpt": "Texto corto para la tarjeta.",
      "badge": "Promocionales",
      "publishedAt": "2026-12-05",
      "updatedAt": "2026-12-05",
      "image": null
    }
  ],
  "total": 1
}
```

### `GET /posts/{slug}`

Devuelve `{ "post": { ... } }`, o 404 si no existe, es borrador o está programado a futuro.

```json
{
  "post": {
    "slug": "tiempos-produccion-promocionales",
    "title": "…",
    "dek": "",
    "excerpt": "…",
    "badge": "Promocionales",
    "author": "Laser Inova",
    "publishedAt": "2026-12-05",
    "updatedAt": "2026-12-05",
    "image": { "src": "https://….public.blob.vercel-storage.com/uploads/images/foto.webp", "alt": "…" },
    "seo": { "title": "…", "description": "…" },
    "sections": [
      {
        "id": "introduccion",
        "heading": "",
        "body": [{ "type": "p", "text": "Texto antes del primer subtítulo." }]
      },
      {
        "id": "factores",
        "heading": "De qué depende el tiempo",
        "body": [
          { "type": "p", "text": ["Con ", { "strong": "negritas" }, ", ", { "em": "cursiva" }, " y ", { "link": "un enlace", "href": "/tienda" }] },
          { "type": "h3", "text": "Subtítulo" },
          { "type": "ul", "items": ["Uno", "Dos"] },
          { "type": "ol", "items": ["Primero", "Segundo"] },
          { "type": "table", "head": ["Factor", "Qué hacer"], "rows": [["Volumen", "Pide la cantidad final"]] }
        ]
      }
    ],
    "faqs": [{ "q": "¿Pregunta?", "a": "Respuesta." }],
    "related": [{ "label": "Promocionales premium", "href": "/subpages/promocionales_premium.html" }],
    "cta": { "title": "¿Tienes fecha de evento?", "text": "Escríbenos.", "whatsappMessage": "Hola, quiero cotizar" }
  }
}
```

## Reglas para pintar

| Dato | Qué considerar |
| --- | --- |
| Texto enriquecido | `p.text`, cada `items[]` y cada celda de tabla son un string **o** un arreglo de strings, `strong`, `em` y `link`. |
| `h3.text` y `heading` | Siempre string. |
| `heading: ""` | Es la introducción: no pintes `<h2>` ni la pongas en el índice. |
| `image`, `cta` | Pueden ser `null`. |
| `dek`, `badge`, `cta.text`, `cta.whatsappMessage` | Pueden venir vacíos. |
| `faqs`, `related` | Pueden ser `[]`. |
| `href` | Ruta del sitio (`/…`) o URL `http(s)`. |
| `slug` | No trae `.html`; lo agrega el sitio. No cambia después de publicado. |
| Fechas | `AAAA-MM-DD`, hora de México. |
| Imágenes | Vienen de Vercel Blob, no de `img.laserinova.com`. Hay que permitir ese dominio. |
| HTML | La API no manda HTML. Escapa todo el texto al pintarlo. |

La tienda arma URL, canonical, datos estructurados, sitemap, `llms.txt`, tiempo de lectura, fecha en español y enlace de WhatsApp.

## Errores

| Código | Significado | Qué hacer en la tienda |
| --- | --- | --- |
| 401 | Llave incorrecta o ausente | Revisar la variable de entorno. |
| 404 | No existe o no está publicado | Mostrar 404. |
| 429 | Más de 120 peticiones por minuto | Reintentar después de 60 s. |
| 503 | El CRM no pudo leer o la API está apagada | Conservar la última copia buena. |

Una respuesta con error **no** significa que no haya artículos: no borres la caché ni publiques el blog vacío.

## Caché

- El CRM guarda la lectura hasta 2 minutos.
- La tienda debe guardar 10 minutos. Un cambio tarda como máximo unos 12.
- Pide la lista una vez y cada artículo cuando se necesite; no los pidas todos en ráfaga (cuida la CPU del CRM).

## Ejemplo (servidor)

```ts
const BASE = "https://app.laserinova.com/api/public/v1";

export async function crm<T>(path: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${process.env.PUBLIC_API_KEY}` },
    next: { revalidate: 600 }, // Next.js; en otro framework usa su caché de 10 min
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`CRM ${res.status}`);
  return res.json();
}

// crm<{ posts: PostCard[]; total: number }>("/posts?limit=60")
// crm<{ post: Post }>(`/posts/${slug}`)
```

Prueba rápida, con la llave en la variable `PUBLIC_API_KEY`:

```bash
curl -H "Authorization: Bearer $PUBLIC_API_KEY" https://app.laserinova.com/api/public/v1/posts
```

## Pendiente del lado de la tienda

1. Leer los dos endpoints y combinar con los artículos que ya son archivos, sin cambiar sus URLs. Si un `slug` se repite, decidir cuál gana.
2. Agregar el bloque `table` (y `ol`, `em` si faltan).
3. Permitir el dominio de imágenes de Vercel Blob.
4. Incluir los artículos del CRM en el sitemap y en `llms.txt`.
5. Comprobar con un artículo publicado: hoy los del CRM están en borrador y la lista puede salir vacía.
