// /api/promos — descuentos con fechas: general, por secciones (categorías) o por productos
import { json, sinAlmacen, autorizado, noAutorizado, leerPromos, hoyCO } from "../lib/comun.js";

const t = (v, max = 100) => String(v ?? "").trim().slice(0, max);
const fecha = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "");

export async function onRequestGet({ env, request }) {
  if (!env.TIENDA) return json([]);
  const l = await leerPromos(env);
  if (new URL(request.url).searchParams.has("todos")) {
    if (!(await autorizado(request, env))) return noAutorizado();
    return json(l);
  }
  // Público: solo las que no han terminado
  const hoy = hoyCO();
  return json(l.filter(p => !p.hasta || p.hasta >= hoy).map(({ id, nombre, porcentaje, alcance, categorias, productos, desde, hasta }) => ({ id, nombre, porcentaje, alcance, categorias, productos, desde, hasta })),
    200, { "Cache-Control": "public, max-age=30" });
}

export async function onRequestPost({ env, request }) {
  const f = sinAlmacen(env); if (f) return f;
  if (!(await autorizado(request, env))) return noAutorizado();
  let d; try { d = await request.json(); } catch { return json({ error: "Datos inválidos" }, 400); }
  const porcentaje = Math.round(Number(d.porcentaje));
  if (!(porcentaje >= 1 && porcentaje <= 90)) return json({ error: "El porcentaje debe ser entre 1 y 90." }, 400);
  const alcance = ["general", "categorias", "productos"].includes(d.alcance) ? d.alcance : "general";
  const categorias = alcance === "categorias" ? (Array.isArray(d.categorias) ? d.categorias : []).map(x => t(x, 60)).filter(Boolean).slice(0, 30) : [];
  const productos = alcance === "productos" ? (Array.isArray(d.productos) ? d.productos : []).map(x => t(x, 60)).filter(Boolean).slice(0, 300) : [];
  if (alcance === "categorias" && !categorias.length) return json({ error: "Elige al menos una sección." }, 400);
  if (alcance === "productos" && !productos.length) return json({ error: "Elige al menos un producto." }, 400);
  const desde = fecha(d.desde), hasta = fecha(d.hasta);
  if (desde && hasta && hasta < desde) return json({ error: "La fecha final no puede ser antes de la fecha de inicio." }, 400);
  const promo = { id: t(d.id, 40).replace(/[^a-z0-9-]/gi, "") || "d-" + Date.now().toString(36) + crypto.randomUUID().slice(0, 4),
    nombre: t(d.nombre, 60) || "Descuento", porcentaje, alcance, categorias, productos, desde, hasta, actualizado: new Date().toISOString() };
  const l = await leerPromos(env);
  const i = l.findIndex(x => x.id === promo.id);
  if (i >= 0) l[i] = promo; else l.unshift(promo);
  await env.TIENDA.put("promos", JSON.stringify(l.slice(0, 100)));
  return json(promo);
}

export async function onRequestDelete({ env, request }) {
  const f = sinAlmacen(env); if (f) return f;
  if (!(await autorizado(request, env))) return noAutorizado();
  const id = new URL(request.url).searchParams.get("id");
  await env.TIENDA.put("promos", JSON.stringify((await leerPromos(env)).filter(x => x.id !== id)));
  return json({ ok: true });
}
