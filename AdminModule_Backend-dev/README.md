# AdminModule Monorepo

A comprehensive backend monorepo for managing admin modules and generating multi-tenant applications.

## 🏗️ Architecture

This monorepo follows a **multi-service architecture** with the following structure:

```
AdminModule_Backend/
├── 📁 Root Admin Backend          # Main admin management system
├── 📁 application-backend/        # Template backend for generated apps
├── 📁 generators/                # App generation system
├── 📁 config/                    # Shared configuration
├── 📁 prisma/                    # Database schemas and migrations
└── 📁 generated-apps/            # Generated application instances
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- npm 8+

### Installation

1. **Clone and install dependencies:**

```bash
git clone <repository-url>
cd AdminModule_Backend
npm install
```

2. **Set up environment variables:**

```bash
cp .env.example .env
# Edit .env with your database credentials
```

3. **Set up databases:**

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed initial data
npm run db:seed
```

4. **Start development servers:**

```bash
# Start main admin backend
npm run dev

# Start application backend (in another terminal)
cd application-backend
npm run dev
```

## 📦 Workspace Structure

### Root Package (`/`)

- **Purpose**: Main admin management system
- **Port**: 3001
- **Features**: User management, app generation, support tickets

### Application Backend (`/application-backend`)

- **Purpose**: Template backend for generated applications
- **Port**: 4826
- **Features**: Consumer management, billing, meters, notifications

### Generated Apps (`/generated-apps/*`)

- **Purpose**: Individual application instances
- **Port**: Dynamic (3002+)
- **Features**: Customized based on selected modules

## 🛠️ Development Commands

### Root Level Commands

```bash
# Development
npm run dev                 # Start main backend
npm run build              # Build all packages
npm run lint               # Lint all packages
npm run format             # Format all code

# Database
npm run db:generate        # Generate Prisma client
npm run db:migrate         # Run migrations
npm run db:seed           # Seed database
npm run db:studio         # Open Prisma Studio

# Testing
npm run test              # Run all tests
npm run test:coverage     # Generate coverage report
```

### Workspace Commands

```bash
# Install dependencies for all workspaces
npm run workspace:install

# Build all workspaces
npm run workspace:build

# Lint all workspaces
npm run workspace:lint
```

## 🗄️ Database Architecture

### Dual Database System

- **Admin Database**: User management, app generation, support tickets
- **Meter Database**: Meter readings, consumption data, billing

### Key Models

- `AdminUsers`: Core user management
- `GeneratedApps`: Multi-tenant application instances
- `SupportTickets`: Complete ticketing system
- `Organizations`: Multi-organization support

## 🔐 Security Features

- **JWT Authentication**: Secure token-based auth
- **Role-based Access Control**: Admin, Manager, Operator, Viewer roles
- **Password Security**: bcrypt hashing with configurable rounds
- **Account Lockout**: Protection against brute force attacks
- **Audit Logging**: Comprehensive activity tracking

## 🚀 App Generation System

The monorepo includes a sophisticated app generation system:

1. **Module Selection**: Choose from predefined modules
2. **Template Processing**: Generate customized applications
3. **Database Setup**: Create isolated database schemas
4. **Deployment**: Automated deployment to specified environments

### Available Modules

- Dashboard & Analytics
- Consumer Management
- User Management & Roles
- Billing & Payments
- Meter Management
- Support Tickets
- Notifications
- Asset Management

## 🐳 Docker Support

### Development

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend
```

### Production

```bash
# Build and deploy
docker-compose -f docker-compose.prod.yml up -d
```

## 📝 Code Standards

### Naming Conventions

- **Variables/Functions**: `camelCase` (e.g., `userEmail`, `calculateTotal`)
- **Classes/Types**: `PascalCase` (e.g., `UserService`, `DashboardPage`)
- **Files/Folders**: `kebab-case` (e.g., `user-profile/`, `auth-service/`)
- **Database Columns**: `snake_case` (e.g., `first_name`, `created_at`)
- **Environment Variables**: `UPPER_SNAKE_CASE` (e.g., `DATABASE_URL`)

### Code Quality

- **ESLint**: Configured with TypeScript support
- **Prettier**: Consistent code formatting
- **EditorConfig**: Cross-editor consistency
- **TypeScript**: Type safety and better DX

## 🔧 Configuration Files

- `.eslintrc.js`: ESLint configuration
- `.prettierrc`: Prettier formatting rules
- `.editorconfig`: Editor settings
- `tsconfig.json`: TypeScript configuration
- `docker-compose.yml`: Container orchestration
- `.env.example`: Environment variables template

## 📊 Monitoring & Logging

- **Health Checks**: Built-in health endpoints
- **Structured Logging**: JSON-formatted logs
- **Error Tracking**: Comprehensive error handling
- **Performance Metrics**: Optional metrics collection

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Follow code standards**: Run `npm run lint` and `npm run format`
4. **Write tests**: Ensure adequate test coverage
5. **Commit changes**: Use conventional commit messages
6. **Push and create PR**: Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: Check the `/docs` folder
- **Issues**: Create GitHub issues for bugs/features
- **Discussions**: Use GitHub discussions for questions
- **Email**: Contact the development team

---

**Built with ❤️ by the AdminModule Team**
