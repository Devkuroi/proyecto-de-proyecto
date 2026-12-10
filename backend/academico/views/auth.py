from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..permissions import SoloAdmin, obtener_rol
from ..serializers import UsuarioSerializer


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        username = (request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        if not username or not password:
            return Response(
                {"detail": "Debes ingresar usuario y contraseña."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request=request, username=username, password=password)
        if user is None:
            existente = User.objects.filter(username=username).first()
            if existente and not existente.is_active and existente.check_password(password):
                return Response(
                    {"detail": "La cuenta de usuario está inactiva. Contacta al administrador."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            return Response(
                {"detail": "Usuario o contraseña incorrectos."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user_id": user.id,
                "username": user.username,
                "rol": obtener_rol(user),
            }
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {
                "user_id": request.user.id,
                "username": request.user.username,
                "rol": obtener_rol(request.user),
            }
        )


class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related("perfil").order_by("username")
    serializer_class = UsuarioSerializer
    permission_classes = [SoloAdmin]

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            raise ValidationError({"detail": "No puedes eliminar tu propia cuenta."})
        instance.delete()
