# EducaSync Backend

API REST de conciliacion de carga academica y programacion docente (HU-01 a HU-11).

## Stack
- Python 3.13 + Django 5.2 + Django REST Framework
- MySQL 8

## Configuracion y arranque (desde `backend/`)

1. Copia `.env.example` a `.env` y ajusta las credenciales de tu servidor MySQL:
   ```powershell
   Copy-Item .env.example .env
   ```
2. (Opcional) Levanta MySQL 8 con Docker Compose:
   ```powershell
   docker compose up -d
   ```
3. Aplica migraciones y crea un superusuario:
   ```powershell
   .venv\Scripts\python.exe manage.py migrate
   .venv\Scripts\python.exe manage.py createsuperuser
   ```
4. Inicia el servidor:
   ```powershell
   .venv\Scripts\python.exe manage.py runserver
   ```

## Pruebas automatizadas

```powershell
$env:DB_ENGINE="sqlite"
.venv\Scripts\python.exe manage.py test academico -v 2
```

## Endpoints principales (`/api/`)
- Autenticacion: `POST /api/auth/login/`, `POST /api/auth/logout/`, `GET /api/auth/me/`
- Curriculo y planeacion (HU-01 a HU-03): `/programas/`, `/competencias/`, `/resultados/`, `/programa-competencias/`, `/competencia-resultados/`, `/proyectos-formativos/`, `/actividades-proyecto/`, `/actividad-proyecto-resultados/`, `/actividades-aprendizaje/`
- Docentes y ubicacion (HU-04 a HU-05): `/docentes/`, `/docente-resultados/`, `/departamentos/`, `/municipios/`, `/ambientes/`
- Fichas y disponibilidad (HU-06 a HU-07): `/fichas/`, `/disponibilidades-docente/`, `/disponibilidades-ambiente/`, `/restricciones-docente/`
- Programacion, cruces, carga y novedades (HU-08 a HU-11): `/sesiones/`, `POST /api/sesiones/validar/`, `GET /api/docentes/carga-mensual/?anio=2026&mes=10`, `/novedades/`
