// Claves PÚBLICAS de Supabase (las mismas de la otra app: está bien que vayan en el frontend)
window.RECREO_CONFIG = {
  SUPABASE_URL: "https://lrsrmblmqvkpltajegqw.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxyc3JtYmxtcXZrcGx0YWplZ3F3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NzMyODQsImV4cCI6MjEwODM0OTI4NH0.crEUsi0jlmC8aaPMPVeR5TxzkBcmQi4ePPpvqHS32KY",

  // La clave pública de las notificaciones (la misma de la otra app)
  VAPID_PUBLIC_KEY: "BFK1DYeXzb9yS1cqHthEXNTlAFoWPsNWcfUXi8g1ct3KHuy7r-a_pgBxhmAKoJ-hetEHq8lwvLqcOt7P335v8gw",

  // La familia: salen como tarjetas en la entrada, en «Soy de la familia de Fernando». Las demás personas se crean su
  // cuenta con «Crear mi cuenta» (desde el 2026-12-31 puede cualquiera con el link).
  FAMILIA: [
    { usuario: "eli", nombre: "Eli", avatar: "🦋", color: "uva" },
    { usuario: "maritza", nombre: "Maritza", avatar: "🌺", color: "coral" },
    { usuario: "max", nombre: "Max", avatar: "🚀", color: "hoja" },
  ],
  // Entran con su cuenta de siempre (usuario@nosotros.invalid)
  YA_TIENEN_CUENTA: ["fernando", "martina"],
};
