"use strict";

// Catálogo público de Misael: solo lectura de productos activos.
// Supabase publica únicamente lo permitido por sus políticas RLS.
(async function cargarCatalogoMisael() {
  const URL = "https://wwamrosmrcjnlsaagdyg.supabase.co";
  const KEY = "sb_publishable_KGIVJ7X6-6HtagspP0se3Q_vr1l1UOR";
  const client = window.supabase?.createClient(URL, KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  if (!client) {
    console.error("No se cargó Supabase para el catálogo de Misael.");
    return;
  }

  // Conservar etiquetas y fotografías originales de cada código.
  const originales = [...products];
  const categoriasFijas = new Set(categories.map(c => c.id));

  try {
    const datos = [];
    const porPagina = 500;
    for (let desde = 0; desde < 10000; desde += porPagina) {
      const { data, error } = await client.from("misael_productos")
        .select("codigo,nombre,precio,categoria,imagen,video,destacado,activo")
        .eq("activo", true)
        .order("id", { ascending: true })
        .range(desde, desde + porPagina - 1);
      if (error) throw error;
      datos.push(...(data || []));
      if (!data || data.length < porPagina) break;
    }

    // Si aún no se ha ejecutado la importación, no reemplazar por una tienda vacía.
    // Evita mostrar los 161 estáticos si el administrador ya ocultó todos los productos.
    if (datos.length === 0) {
      products.splice(0, products.length);
      renderProducts();
      return;
    }

    function urlFoto(valor) {
      const foto = String(valor || "").trim();
      if (!foto) return "";
      if (/^https:\/\//i.test(foto)) return foto;
      if (/^http:\/\//i.test(foto)) return "";
      if (/[/\\]|\.\./.test(foto)) return "";
      return encodeURIComponent(foto);
    }

    const dinamicos = datos.map(registro => {
      const match = /^MS-ORIG-(\d{3})$/.exec(String(registro.codigo || ""));
      const original = match ? originales[Number(match[1]) - 1] : null;
      const categoria = String(registro.categoria || "luz").trim().toLowerCase() || "luz";
      if (!categoriasFijas.has(categoria)) {
        categories.push({
          id: categoria,
          name: categoria.toLocaleUpperCase("es-MX"),
          icon: "🎆"
        });
        categoriasFijas.add(categoria);
      }
      return {
        name: String(registro.nombre || original?.name || "Producto"),
        price: Number(registro.precio) || 0,
        category: categoria,
        tag: original?.tag || (registro.destacado ? "DESTACADO" : ""),
        image: urlFoto(registro.imagen) || original?.image || "",
        video: String(registro.video || "")
      };
    });

    products.splice(0, products.length, ...dinamicos);

    // Respetar una búsqueda que el cliente ya haya escrito mientras carga.
    if (document.getElementById("searchBox")?.value.trim()) searchProducts();
    else renderProducts();
  } catch (error) {
    // No enseñar el inventario obsoleto como si fuera el estado real de Supabase.
    console.error("Error al consultar catálogo Misael:", error);
    const cuenta = document.getElementById("visibleCount");
    const lista = document.getElementById("productCategories");
    if (cuenta) cuenta.textContent = "—";
    if (lista) {
      lista.replaceChildren();
      const aviso = document.createElement("p");
      aviso.className = "catalogo-error";
      aviso.textContent = "No se pudo cargar el catálogo actualizado. Intenta recargar la página.";
      lista.appendChild(aviso);
    }
  }
})();