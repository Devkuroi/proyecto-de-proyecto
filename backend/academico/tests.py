from datetime import date
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import (
    Ambiente,
    Competencia,
    Departamento,
    Docente,
    DocenteResultado,
    EstadoSesion,
    Ficha,
    Jornada,
    Municipio,
    PerfilUsuario,
    Programa,
    RestriccionDocente,
    ResultadoAprendizaje,
    RolUsuario,
)


class EducaSyncAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(username="admin_acad", password="secret")
        PerfilUsuario.objects.create(usuario=self.admin, rol=RolUsuario.ADMIN)

        self.docente_user = User.objects.create_user(username="docente1", password="secret")
        PerfilUsuario.objects.create(usuario=self.docente_user, rol=RolUsuario.DOCENTE)

        self.client.force_authenticate(user=self.admin)

        self.programa = Programa.objects.create(
            codigo="PROG-01",
            nombre="Tecnologia en Desarrollo de Software",
            nivel_formacion="Tecnologo",
            duracion_horas=2200,
        )
        self.competencia = Competencia.objects.create(
            codigo="COMP-01", nombre="Construir software"
        )
        self.resultado1 = ResultadoAprendizaje.objects.create(
            codigo="RA-01", nombre="Disenar modelos relacionales"
        )
        self.resultado2 = ResultadoAprendizaje.objects.create(
            codigo="RA-02", nombre="Implementar APIs REST"
        )
        self.depto = Departamento.objects.create(codigo="76", nombre="Valle del Cauca")
        self.municipio = Municipio.objects.create(
            departamento=self.depto, codigo="76001", nombre="Cali"
        )
        self.ambiente = Ambiente.objects.create(
            municipio=self.municipio,
            codigo="LAB-101",
            nombre="Laboratorio de Sistemas 1",
            tipo="LABORATORIO",
            capacidad_aprendices=30,
        )
        self.ambiente2 = Ambiente.objects.create(
            municipio=self.municipio,
            codigo="AULA-202",
            nombre="Aula 202",
            tipo="AULA",
            capacidad_aprendices=35,
        )
        self.docente = Docente.objects.create(
            usuario=self.docente_user,
            identificacion="1001234567",
            nombres="Elena",
            apellidos="Gomez",
            correo="elena@educasync.edu.co",
            horas_meta_mensual=Decimal("6.00"),
        )
        self.docente2 = Docente.objects.create(
            identificacion="1007654321",
            nombres="Carlos",
            apellidos="Ruiz",
            correo="carlos@educasync.edu.co",
        )
        DocenteResultado.objects.create(
            docente=self.docente, resultado=self.resultado1, autorizado=True
        )
        DocenteResultado.objects.create(
            docente=self.docente2, resultado=self.resultado1, autorizado=True
        )
        self.ficha = Ficha.objects.create(
            numero_ficha="2675801",
            programa=self.programa,
            jornada=Jornada.MANANA,
            numero_aprendices=25,
            fecha_inicio=date(2026, 9, 1),
            fecha_fin=date(2026, 12, 20),
        )
        self.ficha2 = Ficha.objects.create(
            numero_ficha="2675802",
            programa=self.programa,
            jornada=Jornada.MANANA,
            numero_aprendices=20,
            fecha_inicio=date(2026, 9, 1),
            fecha_fin=date(2026, 12, 20),
        )

    def tearDown(self):
        cache.clear()

    def _payload_sesion(self, **overrides):
        base = {
            "ficha": self.ficha.id,
            "ambiente": self.ambiente.id,
            "fecha": "2026-10-05",
            "jornada": Jornada.MANANA,
            "hora_inicio": "08:00:00",
            "hora_fin": "11:00:00",
            "docentes": [{"docente": self.docente.id, "horas_asignadas": "3.00"}],
            "resultados": [{"resultado": self.resultado1.id, "horas_asignadas": "3.00"}],
        }
        base.update(overrides)
        return base

    def test_hu01_y_hu02_programa_y_asociaciones_sin_duplicados(self):
        dup = self.client.post(
            "/api/programas/",
            {
                "codigo": "PROG-01",
                "nombre": "Duplicado",
                "nivel_formacion": "Tecnologo",
                "duracion_horas": 1000,
            },
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        asoc1 = self.client.post(
            "/api/programa-competencias/",
            {"programa": self.programa.id, "competencia": self.competencia.id, "orden": 1, "horas": 120},
        )
        self.assertEqual(asoc1.status_code, status.HTTP_201_CREATED)

        asoc_dup = self.client.post(
            "/api/programa-competencias/",
            {"programa": self.programa.id, "competencia": self.competencia.id, "orden": 2, "horas": 80},
        )
        self.assertEqual(asoc_dup.status_code, status.HTTP_400_BAD_REQUEST)

        cr1 = self.client.post(
            "/api/competencia-resultados/",
            {"competencia": self.competencia.id, "resultado": self.resultado1.id},
        )
        self.assertEqual(cr1.status_code, status.HTTP_201_CREATED)

    def test_hu03_planeacion_proyecto_y_actividades(self):
        pf = self.client.post(
            "/api/proyectos-formativos/",
            {"programa": self.programa.id, "codigo": "PF-01", "nombre": "Plataforma Academica"},
        )
        self.assertEqual(pf.status_code, status.HTTP_201_CREATED)
        ap = self.client.post(
            "/api/actividades-proyecto/",
            {"proyecto": pf.data["id"], "codigo": "AP-01", "nombre": "Modelado 3FN", "orden": 1},
        )
        self.assertEqual(ap.status_code, status.HTTP_201_CREATED)
        apr = self.client.post(
            "/api/actividad-proyecto-resultados/",
            {"actividad_proyecto": ap.data["id"], "resultado": self.resultado1.id, "horas_planeadas": "40.00"},
        )
        self.assertEqual(apr.status_code, status.HTTP_201_CREATED)
        aa = self.client.post(
            "/api/actividades-aprendizaje/",
            {"resultado": self.resultado1.id, "nombre": "Taller DER", "horas_estimadas": "10.00"},
        )
        self.assertEqual(aa.status_code, status.HTTP_201_CREATED)

    def test_hu04_impide_asignar_docente_sin_habilitacion_y_meta_defecto_160(self):
        self.assertEqual(self.docente2.horas_meta_mensual, Decimal("160.00"))
        res = self.client.post(
            "/api/sesiones/",
            self._payload_sesion(
                resultados=[{"resultado": self.resultado2.id, "horas_asignadas": "3.00"}]
            ),
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("no esta habilitado", str(res.data))

    def test_hu06_y_hu08_validacion_horas_y_creacion_sesion(self):
        bad_ficha = self.client.post(
            "/api/fichas/",
            {
                "numero_ficha": "999999",
                "programa": self.programa.id,
                "jornada": Jornada.NOCHE,
                "numero_aprendices": 20,
                "fecha_inicio": "2026-12-01",
                "fecha_fin": "2026-11-01",
            },
        )
        self.assertEqual(bad_ficha.status_code, status.HTTP_400_BAD_REQUEST)

        bad_hours = self.client.post(
            "/api/sesiones/",
            self._payload_sesion(
                resultados=[{"resultado": self.resultado1.id, "horas_asignadas": "2.00"}]
            ),
            format="json",
        )
        self.assertEqual(bad_hours.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("suma de horas", str(bad_hours.data))

        ok = self.client.post("/api/sesiones/", self._payload_sesion(), format="json")
        self.assertEqual(ok.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(ok.data["duracion_horas"]), Decimal("3.00"))

    def test_hu07_restriccion_docente_bloquea_sesion(self):
        RestriccionDocente.objects.create(
            docente=self.docente,
            fecha_inicio=date(2026, 10, 5),
            fecha_fin=date(2026, 10, 5),
            hora_inicio="09:00:00",
            hora_fin="10:00:00",
            motivo="Comite curricular",
        )
        res = self.client.post("/api/sesiones/", self._payload_sesion(), format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Comite curricular", str(res.data))

    def test_hu09_cruces_docente_y_ambiente_con_mensajes_descriptivos(self):
        first = self.client.post("/api/sesiones/", self._payload_sesion(), format="json")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        # Overlapping room with different instructor and ficha
        cruce_amb = self.client.post(
            "/api/sesiones/",
            self._payload_sesion(
                ficha=self.ficha2.id,
                hora_inicio="10:00:00",
                hora_fin="12:00:00",
                docentes=[{"docente": self.docente2.id, "horas_asignadas": "2.00"}],
                resultados=[{"resultado": self.resultado1.id, "horas_asignadas": "2.00"}],
            ),
            format="json",
        )
        self.assertEqual(cruce_amb.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Cruce de ambiente", str(cruce_amb.data))

        # Overlapping instructor in a different room and ficha
        cruce_doc = self.client.post(
            "/api/sesiones/",
            self._payload_sesion(
                ficha=self.ficha2.id,
                ambiente=self.ambiente2.id,
                hora_inicio="09:00:00",
                hora_fin="11:00:00",
                docentes=[{"docente": self.docente.id, "horas_asignadas": "2.00"}],
                resultados=[{"resultado": self.resultado1.id, "horas_asignadas": "2.00"}],
            ),
            format="json",
        )
        self.assertEqual(cruce_doc.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Cruce de docente", str(cruce_doc.data))

        # Updating the same session must not trigger self-conflict
        upd = self.client.patch(
            f"/api/sesiones/{first.data['id']}/",
            {"observaciones": "Ajuste menor"},
            format="json",
        )
        self.assertEqual(upd.status_code, status.HTTP_200_OK)

    def test_hu10_carga_mensual_pendiente_cumplido_excedido(self):
        # 3h -> Pendiente (meta = 6h)
        s1 = self.client.post("/api/sesiones/", self._payload_sesion(fecha="2026-10-05"), format="json")
        self.assertEqual(s1.status_code, status.HTTP_201_CREATED)
        r1 = self.client.get(f"/api/docentes/{self.docente.id}/carga-mensual/?anio=2026&mes=10")
        self.assertEqual(r1.data["estado"], "Pendiente")
        self.assertEqual(Decimal(str(r1.data["horas_programadas"])), Decimal("3.00"))

        # +3h = 6h -> Cumplido
        s2 = self.client.post("/api/sesiones/", self._payload_sesion(fecha="2026-10-06"), format="json")
        self.assertEqual(s2.status_code, status.HTTP_201_CREATED)
        r2 = self.client.get(f"/api/docentes/{self.docente.id}/carga-mensual/?anio=2026&mes=10")
        self.assertEqual(r2.data["estado"], "Cumplido")

        # +3h = 9h -> Excedido
        s3 = self.client.post("/api/sesiones/", self._payload_sesion(fecha="2026-10-07"), format="json")
        self.assertEqual(s3.status_code, status.HTTP_201_CREATED)
        r3 = self.client.get(f"/api/docentes/{self.docente.id}/carga-mensual/?anio=2026&mes=10")
        self.assertEqual(r3.data["estado"], "Excedido")

    def test_hu11_novedades_trazabilidad_y_permisos_docente(self):
        s1 = self.client.post("/api/sesiones/", self._payload_sesion(), format="json")
        self.assertEqual(s1.status_code, status.HTTP_201_CREATED)

        # Docente cannot create sessions directly, but can propose a novedad
        self.client.force_authenticate(user=self.docente_user)
        forbidden = self.client.post(
            "/api/sesiones/", self._payload_sesion(fecha="2026-10-08"), format="json"
        )
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        prop = self.client.post(
            "/api/novedades/",
            {
                "sesion": s1.data["id"],
                "tipo_novedad": "CAMBIO_HORARIO",
                "descripcion": "Solicito mover sesion por incapacidad",
            },
        )
        self.assertEqual(prop.status_code, status.HTTP_201_CREATED)
        self.assertEqual(prop.data["usuario"], self.docente_user.id)

        # Admin cancels session via novedad with aplicar_cancelacion=True
        self.client.force_authenticate(user=self.admin)
        cancel = self.client.post(
            "/api/novedades/",
            {
                "sesion": s1.data["id"],
                "tipo_novedad": "CANCELACION",
                "descripcion": "Cancelacion aprobada por coordinacion",
                "aplicar_cancelacion": True,
            },
        )
        self.assertEqual(cancel.status_code, status.HTTP_201_CREATED)
        sesion_after = self.client.get(f"/api/sesiones/{s1.data['id']}/")
        self.assertEqual(sesion_after.data["estado"], EstadoSesion.CANCELADA)

    def test_login_superusuario_ignora_token_invalido_y_reporta_errores(self):
        super_user = User.objects.create_superuser(
            username="root_admin", email="root@educasync.edu.co", password="Password123!"
        )
        self.client.force_authenticate(user=None)

        # Even with a stale invalid Authorization header, login must succeed
        res = self.client.post(
            "/api/auth/login/",
            {"username": super_user.username, "password": "Password123!"},
            format="json",
            HTTP_AUTHORIZATION="Token token-invalido-viejo",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["rol"], RolUsuario.ADMIN)
        self.assertTrue(res.data["token"])

        # Wrong password returns clear Spanish error
        bad = self.client.post(
            "/api/auth/login/",
            {"username": super_user.username, "password": "wrong"},
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("incorrectos", bad.data["detail"])

        # Inactive user returns clear Spanish error
        super_user.is_active = False
        super_user.save(update_fields=["is_active"])
        inactive = self.client.post(
            "/api/auth/login/",
            {"username": super_user.username, "password": "Password123!"},
            format="json",
        )
        self.assertEqual(inactive.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("inactiva", inactive.data["detail"])

    def test_gestion_usuarios_solo_admin(self):
        # Non-admin cannot access /api/usuarios/
        self.client.force_authenticate(user=self.docente_user)
        forbidden = self.client.get("/api/usuarios/")
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Admin can create, update, deactivate and delete users
        self.client.force_authenticate(user=self.admin)
        created = self.client.post(
            "/api/usuarios/",
            {
                "username": "coord_nuevo",
                "first_name": "Laura",
                "last_name": "Mendez",
                "email": "laura@educasync.edu.co",
                "rol": RolUsuario.COORDINADOR,
                "password": "ClaveSegura1",
                "is_active": True,
            },
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        self.assertEqual(created.data["rol"], RolUsuario.COORDINADOR)
        uid = created.data["id"]

        updated = self.client.patch(
            f"/api/usuarios/{uid}/",
            {"rol": RolUsuario.PROGRAMADOR, "is_active": False},
            format="json",
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        self.assertEqual(updated.data["rol"], RolUsuario.PROGRAMADOR)
        self.assertFalse(updated.data["is_active"])

        # Admin cannot deactivate or delete themselves
        self_deact = self.client.patch(
            f"/api/usuarios/{self.admin.id}/", {"is_active": False}, format="json"
        )
        self.assertEqual(self_deact.status_code, status.HTTP_400_BAD_REQUEST)
        self_del = self.client.delete(f"/api/usuarios/{self.admin.id}/")
        self.assertEqual(self_del.status_code, status.HTTP_400_BAD_REQUEST)

        deleted = self.client.delete(f"/api/usuarios/{uid}/")
        self.assertEqual(deleted.status_code, status.HTTP_204_NO_CONTENT)

    def test_seguridad_logout_revoca_token_y_usuario_sin_perfil_no_falla(self):
        sin_perfil = User.objects.create_user(username="nuevo_sin_perfil", password="PasswordSegura9!")
        self.client.force_authenticate(user=None)

        login_res = self.client.post(
            "/api/auth/login/",
            {"username": sin_perfil.username, "password": "PasswordSegura9!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertEqual(login_res.data["rol"], RolUsuario.DOCENTE)
        token_key = login_res.data["token"]

        logout_res = self.client.post(
            "/api/auth/logout/", HTTP_AUTHORIZATION=f"Token {token_key}"
        )
        self.assertEqual(logout_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Token.objects.filter(key=token_key).exists())

        me_after = self.client.get("/api/auth/me/", HTTP_AUTHORIZATION=f"Token {token_key}")
        self.assertEqual(me_after.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_seguridad_impide_escalada_permisos_y_reasignacion_docente(self):
        s1 = self.client.post("/api/sesiones/", self._payload_sesion(), format="json")
        self.assertEqual(s1.status_code, status.HTTP_201_CREATED)

        # Docente crea su propia restriccion pero no puede reasignarla por PATCH a otro docente
        self.client.force_authenticate(user=self.docente_user)
        rest = self.client.post(
            "/api/restricciones-docente/",
            {
                "docente": self.docente.id,
                "fecha_inicio": "2026-10-12",
                "fecha_fin": "2026-10-12",
                "motivo": "Cita medica",
            },
            format="json",
        )
        self.assertEqual(rest.status_code, status.HTTP_201_CREATED)
        hijack = self.client.patch(
            f"/api/restricciones-docente/{rest.data['id']}/",
            {"docente": self.docente2.id},
            format="json",
        )
        self.assertEqual(hijack.status_code, status.HTTP_403_FORBIDDEN)

        # Decanatura no puede cancelar sesiones mediante novedades ni borrar historial, ni vincular User a Docente
        decanatura = User.objects.create_user(username="decano1", password="PasswordSegura9!")
        PerfilUsuario.objects.create(usuario=decanatura, rol=RolUsuario.DECANATURA)
        self.client.force_authenticate(user=decanatura)

        nov = self.client.post(
            "/api/novedades/",
            {
                "sesion": s1.data["id"],
                "tipo_novedad": "CANCELACION",
                "descripcion": "Intento de cancelacion sin rol de programacion",
                "aplicar_cancelacion": True,
            },
            format="json",
        )
        self.assertEqual(nov.status_code, status.HTTP_201_CREATED)
        self.assertEqual(nov.data["estado"], "REGISTRADA")
        sesion_actual = self.client.get(f"/api/sesiones/{s1.data['id']}/")
        self.assertEqual(sesion_actual.data["estado"], EstadoSesion.PROGRAMADA)

        del_nov = self.client.delete(f"/api/novedades/{nov.data['id']}/")
        self.assertEqual(del_nov.status_code, status.HTTP_403_FORBIDDEN)

        link_user = self.client.patch(
            f"/api/docentes/{self.docente2.id}/",
            {"usuario": self.admin.id},
            format="json",
        )
        self.assertEqual(link_user.status_code, status.HTTP_400_BAD_REQUEST)

    def test_seguridad_validadores_password_throttling_y_filtros_invalidos(self):
        weak = self.client.post(
            "/api/usuarios/",
            {
                "username": "usuario_debil",
                "rol": RolUsuario.DOCENTE,
                "password": "password",
            },
            format="json",
        )
        self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", weak.data)

        bad_filter = self.client.get("/api/sesiones/?ficha=invalido")
        self.assertEqual(bad_filter.status_code, status.HTTP_400_BAD_REQUEST)
        bad_date = self.client.get("/api/sesiones/?fecha_inicio=2026-99-99")
        self.assertEqual(bad_date.status_code, status.HTTP_400_BAD_REQUEST)
        bad_val_id = self.client.post(
            "/api/sesiones/validar/",
            self._payload_sesion(sesion_id="no-entero"),
            format="json",
        )
        self.assertEqual(bad_val_id.status_code, status.HTTP_400_BAD_REQUEST)

        # Carga mensual general debe resolverse en 1 sola consulta SQL (sin N+1)
        with self.assertNumQueries(1):
            res_carga = self.client.get("/api/docentes/carga-mensual/?anio=2026&mes=10")
        self.assertEqual(res_carga.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_carga.data), 2)

        # Rate limiting en login frena ataques de fuerza bruta (>10 intentos/min)
        self.client.force_authenticate(user=None)
        cache.clear()
        codigos = [
            self.client.post(
                "/api/auth/login/",
                {"username": "admin_acad", "password": "wrong"},
                format="json",
            ).status_code
            for _ in range(11)
        ]
        self.assertEqual(codigos[-1], status.HTTP_429_TOO_MANY_REQUESTS)
