"use strict";

// Catálogo público MISAEL: leer solamente productos visibles mediante RLS.
// El inventario y el diseño original se conservan en index.html.
(async function sincronizarCatalogoMisael() {
  const lista = document.getElementById("productCategories");
  const contador = document.getElementById("visibleCount");
  const avisar = (mensaje) => {
    lista.replaceChildren();
    const parrafo = document.createElement("p");
    parrafo.style.cssText = "font-weight:800;text-align:center;padding:30px 12px";
    parrafo.setAttribute("role", "status");
    parrafo.textContent = mensaje;
    lista.appendChild(parrafo);
    contador.textContent = "0";
  };

  if (!window.supabase || typeof SUPABASE_URL === "undefined" ||
      typeof SUPABASE_KEY === "undefined") {
    avisar("No se pudo conectar con el inventario. Actualiza la página.");
    return;
  }

  const etiquetas = new Map(productosOriginales.map((p, i) => [
    "MS-ORIG-" + String(i + 1).padStart(3, "0"), p.tag || ""
  ]));
  const clientePublico = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  try {
    const todos = [];
    const paso = 500;
    for (let inicio = 0; inicio < 10000; inicio += paso) {
      const { data, error } = await clientePublico.from("misael_productos")
        .select("codigo,nombre,categoria,precio,imagen,video,destacado")
        .eq("activo", true)
        .order("codigo", { ascending: true })
        .range(inicio, inicio + paso - 1);
      if (error) throw error;
      todos.push(...(data || []));
      if (!data || data.length < paso) break;
    }

    const visibles = todos.map((p) => {
      const nombre = String(p.nombre || "").trim();
      const categoria = String(p.categoria || "otros").trim().toLowerCase();
      const imagen = String(p.imagen || "").trim();
      // Las fotos originales viven en GitHub Pages; las nuevas en Supabase Storage.
      const ruta = /^https:\/\//i.test(imagen) ? imagen :
        imagen && !/[\\/]|\.\./.test(imagen) ? encodeURIComponent(imagen) : "";
      return {
        name: nombre,
        category: categoria,
        price: p.precio == null ? 0 : Number(p.precio),
        image: ruta,
        video: /^https:\/\//i.test(String(p.video || "")) ? p.video : "",
        tag: etiquetas.get(p.codigo) || (p.destacado ? "DESTACADO" : "")
      };
    }).filter(p => p.name);

    // Categorías nuevas del panel también deben aparecer en la tienda.
    const existentes = new Set(categories.map(c => c.id));
    for (const p of visibles) {
      if (!existentes.has(p.category)) {
        const nombre = p.category.replace(/[-_]/g, " ").toUpperCase();
        categories.push({ id: p.category, name: nombre || "OTROS", icon: "🎆" });
        existentes.add(p.category);
      }
    }
    products.splice(0, products.length, ...visibles);
    if (visibles.length === 0) {
      avisar("Por ahora no hay productos disponibles.");
    } else {
      searchProducts();
    }
  } catch (error) {
    console.error("No fue posible cargar el inventario de Misael:", error);
    avisar("No se pudo cargar el catálogo. Comprueba tu conexión e inténtalo de nuevo.");
  }
})();
