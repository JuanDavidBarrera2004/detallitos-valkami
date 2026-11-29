// /api/ajustes — anuncio, costo del domicilio, dirección, horario, categorías, foto de portada
import { json, sinAlmacen, autorizado, noAutorizado, AJUSTES_BASE, limpiarAjustes } from "../lib/comun.js";

export async function onRequestGet({ env }) {
  if (!env.TIENDA) return json(AJUSTES_BASE);
  const a = (await env.TIENDA.get("ajustes", "json")) || {};
  const r = { ...AJUSTES_BASE, ...a };
  // Ajustes guardados antes de existir "Gorras" y "Otros": se agregan una vez (al volver a guardar quedan fijos)
  if (!a.v2 && Array.isArray(r.categorias)) for (const c of ["Gorras", "Otros"]) if (!r.categorias.includes(c)) r.categorias = [...r.categorias, c];
  delete r.descuentos;
  return json(r, 200, { "Cache-Control": "public, max-age=30" });
}

export async function onRequestPut({ env, request }) {
  const f = sinAlmacen(env); if (f) return f;
  if (!(await autorizado(request, env))) return noAutorizado();
  let datos; try { datos = await request.json(); } catch { return json({ error: "Datos inválidos" }, 400); }
  const a = limpiarAjustes(datos);
  await env.TIENDA.put("ajustes", JSON.stringify(a));
  return json(a);
}
