# Nuestra Cocina

Recetario privado y compartido para **Elías e Ivana**, desarrollado con **React + Vite + Tailwind CSS** y conectado a **Supabase** (Auth, PostgreSQL con RLS por hogar y Edge Function `calculate-macros`).

## Configuración local

1. Instalá las dependencias:
   ```bash
   npm install
   ```
2. Completá las credenciales de tu proyecto de Supabase en `.env.local` (ignorado por Git):
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-supabase-anon-key
   ```
3. Iniciá el servidor de desarrollo:
   ```bash
   npm run dev
   ```

## Funcionalidades principales

- **Autenticación privada**: ingreso con email y contraseña vía Supabase Auth con sesión persistente y botón de cierre de sesión.
- **Inicio y buscador**: búsqueda por título o ingrediente y filtro por categoría (`Todas`, `Almuerzo / Cena`, `Proteico`, `Desayuno / Merienda`, `Postre`, `Meal Prep`).
- **Modo Cocina**: escalador interactivo de porciones (`-` / `+`) con recálculo automático de cantidades, checklist táctil de ingredientes y pasos, consejos destacados, nota nutricional IA y envío directo de ingredientes escalados a la Lista de Compras.
- **Crear y editar recetas**: vista previa en vivo de la foto, listas dinámicas reordenables de ingredientes y pasos, y botón **Calcular macros con IA** (`calculate-macros`) con campos editables manualmente.
- **Lista de Compras compartida**: agregar productos, marcar/desmarcar comprados, borrar ítems y limpiar comprados.
