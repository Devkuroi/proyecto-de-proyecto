from decimal import Decimal

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework.authtoken.models import Token

from .models import (
    ActividadAprendizaje,
    ActividadProyecto,
    ActividadProyectoResultado,
    Ambiente,
    Competencia,
    CompetenciaResultado,
    Departamento,
    DisponibilidadAmbiente,
    DisponibilidadDocente,
    Docente,
    DocenteResultado,
    EstadoNovedad,
    EstadoSesion,
    Ficha,
    Municipio,
    NovedadProgramacion,
    PerfilUsuario,
    Programa,
    ProgramaCompetencia,
    ProgramacionSesion,
    ProyectoFormativo,
    RestriccionDocente,
    ResultadoAprendizaje,
    RolUsuario,
    SesionDocente,
    SesionResultado,
    TipoNovedad,
)
from .permissions import ROLES_PROGRAMACION, obtener_rol
from .services import guardar_sesion, sincronizar_docente_desde_usuario


class ProgramaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programa
        fields = "__all__"


class CompetenciaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Competencia
        fields = "__all__"


class ResultadoAprendizajeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResultadoAprendizaje
        fields = "__all__"


class ProgramaCompetenciaSerializer(serializers.ModelSerializer):
    programa_nombre = serializers.CharField(source="programa.nombre", read_only=True)
    competencia_nombre = serializers.CharField(source="competencia.nombre", read_only=True)

    class Meta:
        model = ProgramaCompetencia
        fields = "__all__"


class CompetenciaResultadoSerializer(serializers.ModelSerializer):
    competencia_nombre = serializers.CharField(source="competencia.nombre", read_only=True)
    resultado_nombre = serializers.CharField(source="resultado.nombre", read_only=True)

    class Meta:
        model = CompetenciaResultado
        fields = "__all__"


class ProyectoFormativoSerializer(serializers.ModelSerializer):
    programa_nombre = serializers.CharField(source="programa.nombre", read_only=True)

    class Meta:
        model = ProyectoFormativo
        fields = "__all__"


class ActividadProyectoSerializer(serializers.ModelSerializer):
    proyecto_nombre = serializers.CharField(source="proyecto.nombre", read_only=True)

    class Meta:
        model = ActividadProyecto
        fields = "__all__"


class ActividadProyectoResultadoSerializer(serializers.ModelSerializer):
    actividad_nombre = serializers.CharField(source="actividad_proyecto.nombre", read_only=True)
    resultado_nombre = serializers.CharField(source="resultado.nombre", read_only=True)

    class Meta:
        model = ActividadProyectoResultado
        fields = "__all__"


class ActividadAprendizajeSerializer(serializers.ModelSerializer):
    resultado_nombre = serializers.CharField(source="resultado.nombre", read_only=True)

    class Meta:
        model = ActividadAprendizaje
        fields = "__all__"


class DepartamentoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Departamento
        fields = "__all__"


class MunicipioSerializer(serializers.ModelSerializer):
    departamento_nombre = serializers.CharField(source="departamento.nombre", read_only=True)

    class Meta:
        model = Municipio
        fields = "__all__"


class AmbienteSerializer(serializers.ModelSerializer):
    municipio_nombre = serializers.CharField(source="municipio.nombre", read_only=True)
    departamento_nombre = serializers.CharField(
        source="municipio.departamento.nombre", read_only=True
    )

    class Meta:
        model = Ambiente
        fields = "__all__"


class DocenteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Docente
        fields = "__all__"

    def validate_usuario(self, value):
        request = self.context.get("request")
        actual = getattr(self.instance, "usuario", None)
        if value != actual and (not request or obtener_rol(request.user) != RolUsuario.ADMIN):
            raise serializers.ValidationError(
                "Solo un administrador puede vincular cuentas de usuario a docentes."
            )
        return value


class DocenteResultadoSerializer(serializers.ModelSerializer):
    docente_nombre = serializers.CharField(source="docente.__str__", read_only=True)
    resultado_nombre = serializers.CharField(source="resultado.nombre", read_only=True)

    class Meta:
        model = DocenteResultado
        fields = "__all__"


class FichaSerializer(serializers.ModelSerializer):
    programa_nombre = serializers.CharField(source="programa.nombre", read_only=True)

    class Meta:
        model = Ficha
        fields = "__all__"

    def validate(self, attrs):
        inicio = attrs.get("fecha_inicio", getattr(self.instance, "fecha_inicio", None))
        fin = attrs.get("fecha_fin", getattr(self.instance, "fecha_fin", None))
        if inicio and fin and fin < inicio:
            raise serializers.ValidationError(
                {"fecha_fin": "La fecha de fin debe ser mayor o igual a la fecha de inicio."}
            )
        return attrs


class DisponibilidadDocenteSerializer(serializers.ModelSerializer):
    class Meta:
        model = DisponibilidadDocente
        fields = "__all__"

    def validate(self, attrs):
        inicio = attrs.get("hora_inicio", getattr(self.instance, "hora_inicio", None))
        fin = attrs.get("hora_fin", getattr(self.instance, "hora_fin", None))
        if inicio and fin and fin <= inicio:
            raise serializers.ValidationError(
                {"hora_fin": "La hora de fin debe ser mayor a la hora de inicio."}
            )
        return attrs


class DisponibilidadAmbienteSerializer(serializers.ModelSerializer):
    class Meta:
        model = DisponibilidadAmbiente
        fields = "__all__"

    def validate(self, attrs):
        inicio = attrs.get("hora_inicio", getattr(self.instance, "hora_inicio", None))
        fin = attrs.get("hora_fin", getattr(self.instance, "hora_fin", None))
        if inicio and fin and fin <= inicio:
            raise serializers.ValidationError(
                {"hora_fin": "La hora de fin debe ser mayor a la hora de inicio."}
            )
        return attrs


class RestriccionDocenteSerializer(serializers.ModelSerializer):
    class Meta:
        model = RestriccionDocente
        fields = "__all__"

    def validate(self, attrs):
        f_ini = attrs.get("fecha_inicio", getattr(self.instance, "fecha_inicio", None))
        f_fin = attrs.get("fecha_fin", getattr(self.instance, "fecha_fin", None))
        h_ini = attrs.get("hora_inicio", getattr(self.instance, "hora_inicio", None))
        h_fin = attrs.get("hora_fin", getattr(self.instance, "hora_fin", None))
        if f_ini and f_fin and f_fin < f_ini:
            raise serializers.ValidationError(
                {"fecha_fin": "La fecha de fin no puede ser anterior a la fecha de inicio."}
            )
        if bool(h_ini) != bool(h_fin):
            raise serializers.ValidationError(
                {"hora_fin": "Debe indicar hora_inicio y hora_fin juntas o dejar ambas vacias."}
            )
        if h_ini and h_fin and h_fin <= h_ini:
            raise serializers.ValidationError(
                {"hora_fin": "La hora de fin debe ser mayor a la hora de inicio."}
            )
        return attrs


class SesionDocenteInputSerializer(serializers.Serializer):
    docente = serializers.PrimaryKeyRelatedField(queryset=Docente.objects.all())
    docente_nombre = serializers.CharField(source="docente.__str__", read_only=True)
    horas_asignadas = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0.25")
    )


class SesionResultadoInputSerializer(serializers.Serializer):
    resultado = serializers.PrimaryKeyRelatedField(queryset=ResultadoAprendizaje.objects.all())
    resultado_nombre = serializers.CharField(source="resultado.nombre", read_only=True)
    horas_asignadas = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0.25")
    )


class ProgramacionSesionSerializer(serializers.ModelSerializer):
    docentes = SesionDocenteInputSerializer(source="docentes_asignados", many=True)
    resultados = SesionResultadoInputSerializer(source="resultados_asignados", many=True)
    duracion_horas = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    ficha_numero = serializers.CharField(source="ficha.numero_ficha", read_only=True)
    ambiente_nombre = serializers.CharField(source="ambiente.nombre", read_only=True)

    class Meta:
        model = ProgramacionSesion
        fields = [
            "id",
            "ficha",
            "ficha_numero",
            "ambiente",
            "ambiente_nombre",
            "fecha",
            "dia_semana",
            "jornada",
            "hora_inicio",
            "hora_fin",
            "duracion_horas",
            "estado",
            "observaciones",
            "docentes",
            "resultados",
            "creado_por",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = ["dia_semana", "creado_por", "creado_en", "actualizado_en"]

    def create(self, validated_data):
        docentes_data = validated_data.pop("docentes_asignados")
        resultados_data = validated_data.pop("resultados_asignados")
        request = self.context.get("request")
        usuario = request.user if request and request.user.is_authenticated else None
        return guardar_sesion(
            validated_data=validated_data,
            docentes_data=docentes_data,
            resultados_data=resultados_data,
            usuario=usuario,
        )

    def update(self, instance, validated_data):
        docentes_data = validated_data.pop("docentes_asignados", None)
        resultados_data = validated_data.pop("resultados_asignados", None)
        if docentes_data is None:
            docentes_data = [
                {"docente": sd.docente, "horas_asignadas": sd.horas_asignadas}
                for sd in instance.docentes_asignados.select_related("docente")
            ]
        if resultados_data is None:
            resultados_data = [
                {"resultado": sr.resultado, "horas_asignadas": sr.horas_asignadas}
                for sr in instance.resultados_asignados.select_related("resultado")
            ]
        merged = {
            "ficha": validated_data.get("ficha", instance.ficha),
            "ambiente": validated_data.get("ambiente", instance.ambiente),
            "fecha": validated_data.get("fecha", instance.fecha),
            "jornada": validated_data.get("jornada", instance.jornada),
            "hora_inicio": validated_data.get("hora_inicio", instance.hora_inicio),
            "hora_fin": validated_data.get("hora_fin", instance.hora_fin),
            "estado": validated_data.get("estado", instance.estado),
            "observaciones": validated_data.get("observaciones", instance.observaciones),
        }
        return guardar_sesion(
            validated_data=merged,
            docentes_data=docentes_data,
            resultados_data=resultados_data,
            instance=instance,
        )


class NovedadProgramacionSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source="usuario.username", read_only=True)
    aplicar_cancelacion = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = NovedadProgramacion
        fields = [
            "id",
            "sesion",
            "tipo_novedad",
            "fecha",
            "descripcion",
            "estado",
            "usuario",
            "usuario_nombre",
            "aplicar_cancelacion",
        ]
        read_only_fields = ["fecha", "usuario"]

    @transaction.atomic
    def create(self, validated_data):
        aplicar_cancelacion = validated_data.pop("aplicar_cancelacion", False)
        request = self.context["request"]
        rol = obtener_rol(request.user)
        if rol not in ROLES_PROGRAMACION:
            validated_data["estado"] = EstadoNovedad.REGISTRADA
            aplicar_cancelacion = False
        novedad = NovedadProgramacion.objects.create(**validated_data, usuario=request.user)
        if aplicar_cancelacion and novedad.tipo_novedad == TipoNovedad.CANCELACION:
            sesion = ProgramacionSesion.objects.select_for_update().get(pk=novedad.sesion_id)
            sesion.estado = EstadoSesion.CANCELADA
            sesion.save(update_fields=["estado", "actualizado_en"])
            novedad.sesion = sesion
            novedad.estado = EstadoNovedad.APLICADA
            novedad.save(update_fields=["estado"])
        return novedad


class UsuarioSerializer(serializers.ModelSerializer):
    rol = serializers.ChoiceField(choices=RolUsuario.choices, required=False)
    password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, min_length=8
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "rol",
            "is_active",
            "is_superuser",
            "password",
        ]
        read_only_fields = ["id", "is_superuser"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["rol"] = obtener_rol(instance)
        return data

    def validate(self, attrs):
        password = attrs.get("password")
        if self.instance is None and not password:
            raise serializers.ValidationError(
                {"password": "Debes definir una contraseña de al menos 8 caracteres."}
            )
        if password:
            candidato = self.instance or User(
                username=attrs.get("username", ""),
                first_name=attrs.get("first_name", ""),
                last_name=attrs.get("last_name", ""),
                email=attrs.get("email", ""),
            )
            try:
                validate_password(password, user=candidato)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"password": list(exc.messages)}) from exc

        request = self.context.get("request")
        if self.instance is not None and request and request.user.id == self.instance.id:
            if attrs.get("is_active") is False:
                raise serializers.ValidationError(
                    {"is_active": "No puedes desactivar tu propia cuenta."}
                )
            if "rol" in attrs and attrs["rol"] != RolUsuario.ADMIN:
                raise serializers.ValidationError(
                    {"rol": "No puedes cambiar tu propio rol de administrador."}
                )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        rol = validated_data.pop("rol", RolUsuario.DOCENTE)
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        perfil, _ = PerfilUsuario.objects.update_or_create(usuario=user, defaults={"rol": rol})
        user.perfil = perfil
        sincronizar_docente_desde_usuario(user, rol)
        return user

    @transaction.atomic
    def update(self, instance, validated_data):
        rol = validated_data.pop("rol", None)
        password = validated_data.pop("password", "")
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        if rol is not None:
            perfil, _ = PerfilUsuario.objects.update_or_create(
                usuario=instance, defaults={"rol": rol}
            )
            instance.perfil = perfil
        sincronizar_docente_desde_usuario(instance, obtener_rol(instance))
        request = self.context.get("request")
        cambio_clave_ajena = bool(password) and (not request or request.user.id != instance.id)
        if not instance.is_active or cambio_clave_ajena:
            Token.objects.filter(user=instance).delete()
        return instance
