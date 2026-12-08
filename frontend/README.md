# EducaSync Frontend

Aplicacion web en Angular 22 para la plataforma de programacion academica y control de carga docente.

## Direccion visual
Consulta [DESIGN.md](./DESIGN.md) para los tokens de color, tipografia editorial y reglas de composicion.

## Arranque local (desde `frontend/`)

```powershell
npm install
npm start
```

Disponible en `http://localhost:4200`. Consume la API REST del backend en `http://127.0.0.1:8000/api` (configurado en `src/app/core/auth.service.ts`).

## Compilacion y pruebas

```powershell
npm run build
npm test
```
