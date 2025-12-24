import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import federation from '@originjs/vite-plugin-federation'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// Development configuration with enhanced CORS handling
export default defineConfig({
  // base: '/staging/admin/',
  plugins: [
    react(),
    tailwindcss(),
    federation({
      name: 'SuperAdmin',
      filename: 'remoteEntry.js',
      remotes: {
        'bestinfra-admin': 'https://bestinfra.app/staging/admin/assets/remoteEntry.js',
      },
      exposes: {
        './Sidebar': './src/components/global/Sidebar.tsx',
        './Header': './src/components/global/Header.tsx',
        './Page': './src/components/global/PageC.tsx',
        './providers/ThemeProvider': './src/providers/ThemeProvider.tsx',
        './Login': './src/pages/SubLogin.tsx',
        './context/AuthContext': './src/context/AuthContext.tsx',
        './components/auth/ProtectedRoute': './src/components/auth/ProtectedRoute.tsx',
      },
      shared : [
        'react', 
        'react-dom',
        'reactflow',
        'react-router-dom',
        'echarts-for-react',
      ],
    }),
  ],
  server: {
    port: 1700,
    cors: {
      origin: ['http://localhost:1700', 'https://bestinfra.app'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    },
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    },
    proxy: {
      '/staging/admin/assets': {
        target: 'https://bestinfra.app',
        changeOrigin: true,
        secure: false,
        headers: {
          'Access-Control-Allow-Origin': '*',
        },
      },
    },
  },
  build: {
    target: 'esnext',
    minify: false,
    cssCodeSplit: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@api': path.resolve(__dirname, './src/api'),
      '@components': path.resolve(__dirname, './src/components'), 
      '@pages': path.resolve(__dirname, './src/pages'),
      '@graphs': path.resolve(__dirname, './src/graphs'),
      '@context': path.resolve(__dirname, './src/context'),
      '@contexts': path.resolve(__dirname, './src/contexts'),
      '@providers': path.resolve(__dirname, './src/providers'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@types': path.resolve(__dirname, './src/types'),
    },
  },
  preview: {
    port: 3000,
  },
})
