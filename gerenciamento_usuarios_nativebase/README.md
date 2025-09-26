# Gerenciamento de Usuários (NativeBase + JWT)

Estrutura:
- backend/   -> Node.js + Express + JWT (role-based)
- frontend/  -> Expo + NativeBase app (login, list, create/edit modal, buttons disabled by role)

**Admin (seed)**
- email: admin@local
- senha: Admin123!

**Como rodar**
1. Suba o Postgres com seu docker-compose (como você já tem):
   docker compose up -d

2. Backend:
   cd backend
   npm install
   npm start
   - O backend criará/ajustará o banco e a tabela automaticamente e fará hash da senha do admin.

3. Frontend:
   cd frontend
   npm install
   npm start
   - Abra via Expo no emulador/dispositivo.
   - Se necessário altere API para 10.0.2.2 no App.js para emulador Android.

**Notas**
- Senhas agora são armazenadas hashed com bcrypt.
- JWT secret padrão está em código (para desenvolvimento). Em produção, defina JWT_SECRET via env.
- Regras:
  - Administrador: criar, editar, excluir
  - Gerencial: editar
  - Visualização: apenas ver
- Botões aparecem para todos, mas são desabilitados conforme role (conforme solicitado).
