# Interpark Property Management System - Frontend

A modern, production-ready property management system frontend built with **Next.js 16**, **React 19**, and **TypeScript**. This application provides a comprehensive interface for managing properties, with features including reporting, analytics, and data export capabilities.

## 📋 Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Development](#development)
- [Project Structure](#project-structure)
- [Key Features](#key-features)
- [Environment Setup](#environment-setup)
- [Building & Deployment](#building--deployment)
- [Testing](#testing)
- [Code Quality](#code-quality)
- [Contributing](#contributing)
- [Troubleshooting](#troubleshooting)
- [Resources](#resources)

## 🎯 Project Overview

The Interpark Property Management System is a comprehensive frontend application designed to streamline property operations. It provides an intuitive interface for managing properties, viewing analytics, generating reports, and exporting data in multiple formats.

**Version:** 0.1.0  
**Status:** Active Development  
**Primary Language:** TypeScript (99.9%)

## 🛠️ Tech Stack

### Core Framework
- **Next.js 16** - React framework with App Router, SSR, SSG, and API routes
- **React 19** - Latest React with concurrent features
- **TypeScript 5** - Type-safe development

### Styling & UI
- **Tailwind CSS 4** - Utility-first CSS framework
- **Radix UI** - Unstyled, accessible component library
  - `@radix-ui/react-select` - Custom select dropdown
  - `@radix-ui/react-switch` - Toggle switches
- **Lucide React** - Icon library
- **Framer Motion 12** - Animation library

### Forms & Validation
- **React Hook Form 7** - Performant form handling
- Built-in form validation and error handling

### API & Data
- **Axios 1.13** - HTTP client for API requests
- **js-cookie 3** - Cookie management (for authentication tokens)

### Data & Reporting
- **Recharts 3** - React charting library for dashboards
- **ExcelJS 4** - Excel file generation and manipulation
- **React-PDF** - PDF generation

### Utilities
- **date-fns 4** - Modern date utility library
- **clsx 2** - Conditional className builder
- **tailwind-merge 3** - Merge Tailwind CSS classes without conflicts

### Development Tools
- **ESLint 9** - Code linting
- **ESLint Config Next** - Next.js-specific linting rules

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 18.17 or higher (LTS recommended)
- **npm** 9+ or **yarn** 4+, or **pnpm** 9+, or **bun** 1+
- **Git**
- A text editor or IDE (VSCode recommended)

### Recommended Tools
- **VSCode Extensions:**
  - ES7+ React/Redux/React-Native snippets
  - Tailwind CSS IntelliSense
  - TypeScript Vue Plugin (Volar)
  - ESLint
  - Prettier

## 🚀 Installation

### 1. Clone the Repository
```bash
git clone https://github.com/interparkenterprises/interpark-property-system-frontend.git
cd interpark-property-system-frontend
```

### 2. Install Dependencies
Using npm:
```bash
npm install
```

Or with your preferred package manager:
```bash
yarn install
# or
pnpm install
# or
bun install
```

### 3. Configure Environment Variables
Create a `.env.local` file in the root directory (never commit this file):

```bash
cp .env.example .env.local  # if available, otherwise create manually
```

Add the following environment variables:
```env
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:8000  # Backend API URL
NEXT_PUBLIC_API_TIMEOUT=30000              # API timeout in milliseconds

# Authentication
NEXT_PUBLIC_AUTH_ENABLED=true

# Application
NEXT_PUBLIC_APP_NAME=Interpark Property Management
NEXT_PUBLIC_APP_ENV=development            # development, staging, production
```

**Important:** Variables prefixed with `NEXT_PUBLIC_` are exposed to the browser. Never include sensitive tokens or secrets with this prefix.

## 🏃 Getting Started

### Development Server
Start the development server:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`

### Hot Reload
The application supports hot module replacement (HMR). Any changes you make to files will automatically reload in the browser.

### First Run Checklist
- [ ] Dependencies installed
- [ ] `.env.local` configured with API URL
- [ ] Development server running on port 3000
- [ ] Browser opens to `http://localhost:3000`
- [ ] No console errors in DevTools

## 📁 Project Structure

```
interpark-property-system-frontend/
├── app/                          # Next.js App Router
│   ├── layout.tsx               # Root layout wrapper
│   ├── page.tsx                 # Home page
│   ├── api/                     # API routes (if needed)
│   └── [dynamic-routes]/        # Dynamic route segments
├── components/                   # Reusable React components
│   ├── ui/                      # UI components (buttons, modals, etc.)
│   ├── forms/                   # Form components
│   └── layout/                  # Layout components (navbar, sidebar, etc.)
├── hooks/                        # Custom React hooks
├── lib/                          # Utility functions and helpers
│   ├── api.ts                   # API client configuration
│   ├── auth.ts                  # Authentication utilities
│   └── utils.ts                 # General utilities
├── types/                        # TypeScript type definitions
│   └── index.ts                 # Global types and interfaces
├── styles/                       # Global styles
│   └── globals.css              # Tailwind directives
├── public/                       # Static assets
│   ├── images/
│   ├── icons/
│   └── fonts/
├── .env.example                 # Environment variables template
├── .eslintrc.json              # ESLint configuration
├── next.config.ts              # Next.js configuration
├── tailwind.config.ts          # Tailwind CSS configuration
├── tsconfig.json               # TypeScript configuration
├── package.json                # Dependencies and scripts
└── README.md                   # This file
```

## ✨ Key Features

### Current Implementation
- **Modern UI/UX** - Built with Tailwind CSS and Radix UI for accessibility
- **Type Safety** - Full TypeScript support across the application
- **Responsive Design** - Mobile-first, works on all screen sizes
- **Form Handling** - React Hook Form for efficient form management
- **Data Export** - Excel and PDF export capabilities
- **Analytics & Charts** - Recharts for interactive data visualization
- **API Integration** - Axios-based HTTP client with interceptors ready
- **Animation Support** - Framer Motion for smooth transitions and animations
- **Cookie Management** - Session and authentication token storage

### Planned Features
- Enhanced authentication flow
- Real-time data synchronization
- Advanced reporting dashboard
- Mobile app companion

## 🔧 Development

### Available Commands

```bash
# Start development server with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint

# Format code with Prettier (if configured)
npm run format
```

### Code Standards

#### TypeScript
- All files should use `.ts` or `.tsx` extensions
- Use strict typing; avoid `any` type
- Define interfaces for API responses and component props

#### React Components
- Use functional components with hooks
- Keep components focused and single-responsibility
- Extract reusable logic into custom hooks

#### Styling
- Use Tailwind CSS for all styling
- Use `clsx` or `tailwind-merge` for conditional classes
- Maintain consistent spacing and sizing

#### File Naming
- Components: PascalCase (e.g., `UserProfile.tsx`)
- Utilities: camelCase (e.g., `formatDate.ts`)
- Types: PascalCase (e.g., `UserProps.ts`)
- Files in `app/` directory: lowercase with hyphens (e.g., `user-profile/`)

### Example: Creating a Component

```typescript
// components/ui/Button.tsx
import React from 'react';
import clsx from 'clsx';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', className, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          'font-semibold rounded transition-colors',
          {
            'bg-blue-600 text-white hover:bg-blue-700': variant === 'primary',
            'bg-gray-200 text-gray-800 hover:bg-gray-300': variant === 'secondary',
            'bg-red-600 text-white hover:bg-red-700': variant === 'danger',
            'px-3 py-2 text-sm': size === 'sm',
            'px-4 py-2': size === 'md',
            'px-6 py-3 text-lg': size === 'lg',
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
```

## 🌍 Environment Setup

### Local Development Environment

#### `.env.local` Variables
```env
# Backend API
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_API_TIMEOUT=30000

# Auth
NEXT_PUBLIC_AUTH_ENABLED=true
NEXT_PUBLIC_AUTH_TOKEN_KEY=auth_token

# Feature Flags
NEXT_PUBLIC_ENABLE_REPORTING=true
NEXT_PUBLIC_ENABLE_EXPORTS=true
```

#### Staging Environment
Contact the DevOps team for staging credentials.

#### Production Environment
Never expose production environment variables in the repository. Use GitHub Secrets or your hosting provider's environment management.

### API Configuration

The application uses Axios for API requests. Configure your API client in `lib/api.ts`:

```typescript
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: parseInt(process.env.NEXT_PUBLIC_API_TIMEOUT || '30000', 10),
});

// Add request interceptor for authentication
apiClient.interceptors.request.use((config) => {
  const token = document.cookie
    .split('; ')
    .find(row => row.startsWith('auth_token='))
    ?.split('=')[1];
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  
  return config;
});
```

## 🏗️ Building & Deployment

### Production Build

1. **Build the application:**
   ```bash
   npm run build
   ```
   This creates an optimized production build in the `.next` folder.

2. **Start production server:**
   ```bash
   npm start
   ```

### Deployment Options

#### Vercel (Recommended)
Vercel is the creator of Next.js and provides the best integration:

1. Push to GitHub
2. Connect repository on [vercel.com](https://vercel.com)
3. Vercel automatically detects Next.js and configures optimally
4. Push to `main` branch automatically deploys to production

#### Docker
```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
EXPOSE 3000
CMD ["npm", "start"]
```

#### Traditional VPS/Server
1. Build locally: `npm run build`
2. Deploy `.next` folder and `package.json`
3. Install production dependencies: `npm ci --only=production`
4. Use process manager (PM2) to run `npm start`
5. Set up reverse proxy (Nginx) to port 3000

## 🧪 Testing

### Running Tests
(Currently no test framework configured - consider adding Jest and React Testing Library)

```bash
# This will be available after test setup
npm run test
```

### Recommended Testing Stack
- **Jest** - Unit testing framework
- **React Testing Library** - Component testing
- **Playwright** - E2E testing

### Manual Testing Checklist
- [ ] Forms submit correctly
- [ ] API responses display properly
- [ ] Exports (PDF/Excel) work
- [ ] Responsive design on mobile
- [ ] Authentication flow works
- [ ] Error handling displays messages

## 📊 Code Quality

### Linting
Run ESLint to check for code issues:

```bash
npm run lint
```

Fix auto-fixable issues:
```bash
npm run lint -- --fix
```

### TypeScript Checking
TypeScript is checked during build:
```bash
npx tsc --noEmit
```

### Code Review Standards
- All PRs require code review
- TypeScript strict mode enabled
- ESLint must pass
- No console warnings in production build
- Test coverage for critical paths

## 🤝 Contributing

### Workflow
1. Create a feature branch: `git checkout -b feature/your-feature-name`
2. Make your changes following code standards
3. Commit with clear messages: `git commit -m "feat: add user profile page"`
4. Push to remote: `git push origin feature/your-feature-name`
5. Create a Pull Request with description
6. Address review feedback
7. Merge after approval

### Commit Message Format
Follow conventional commits:
- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting)
- `refactor:` - Code refactoring without feature changes
- `perf:` - Performance improvements
- `chore:` - Build, CI, or tooling changes
- `test:` - Adding or updating tests

### Pull Request Checklist
- [ ] Feature branch created from `main`
- [ ] Changes follow code standards
- [ ] TypeScript compiles without errors
- [ ] ESLint passes
- [ ] Manual testing completed
- [ ] PR description explains changes
- [ ] No console errors/warnings
- [ ] Environment variables documented

## 🔍 Troubleshooting

### Common Issues

#### Port 3000 Already in Use
```bash
# Find and kill process on port 3000
# On macOS/Linux:
lsof -ti:3000 | xargs kill -9

# On Windows:
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

#### Dependency Issues
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

#### Build Fails with TypeScript Errors
```bash
# Check TypeScript errors
npx tsc --noEmit

# Often resolved by:
npm run build
```

#### Hot Reload Not Working
- Ensure `.next` folder is not cached by your editor
- Restart the development server
- Clear browser cache (Ctrl+Shift+Delete)

#### API Requests Failing
- Verify `NEXT_PUBLIC_API_URL` in `.env.local`
- Check if backend is running
- Verify CORS is enabled on backend
- Check browser console for CORS errors

### Getting Help
- Check existing GitHub Issues
- Review Next.js docs: https://nextjs.org/docs
- Check Tailwind CSS docs: https://tailwindcss.com/docs
- Ask in team Slack channel

## 📚 Resources

### Documentation
- [Next.js 16 Docs](https://nextjs.org/docs)
- [React 19 Docs](https://react.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [Tailwind CSS Docs](https://tailwindcss.com/docs)
- [React Hook Form Docs](https://react-hook-form.com)

### Dependencies
- [Radix UI Primitives](https://www.radix-ui.com)
- [Lucide Icons](https://lucide.dev)
- [Recharts Documentation](https://recharts.org)
- [Framer Motion](https://www.framer.com/motion)
- [Axios Docs](https://axios-http.com)

### Learning Resources
- [Next.js Learn Course](https://nextjs.org/learn)
- [TypeScript Deep Dive](https://basarat.gitbook.io/typescript)
- [Tailwind CSS Tutorial](https://tailwindcss.com/docs/installation)
- [React Patterns](https://react-patterns.com)

### Tools & Services
- [Vercel Dashboard](https://vercel.com)
- [GitHub](https://github.com)
- [VS Code](https://code.visualstudio.com)

---

## 📝 License

This project is proprietary and maintained by Interpark Enterprises. All rights reserved.

## 👥 Team

For questions or issues, contact the development team or create an issue on GitHub.

**Last Updated:** August 2024
**Current Version:** 0.1.0
