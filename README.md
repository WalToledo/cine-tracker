# 🎬 CineTracker

CineTracker es una aplicación web Full-Stack diseñada para el seguimiento y gestión de películas. Permite a los usuarios explorar tendencias, buscar títulos específicos, ver detalles completos (elenco, directores, trailers), gestionar una lista de seguimiento personalizada y publicar reseñas.

## Características Principales
* **Exploración de Películas:** Catálogo impulsado por la API de TMDB (The Movie Database), consumido de forma segura a través de un proxy en el servidor.
* **Búsqueda Avanzada:** Búsqueda paginada en tiempo real con sugerencias interactivas y persistencia de búsquedas recientes.
* **Gestión de Cuentas:** Registro de usuarios y sistema de perfiles, con autenticación robusta basada en JWT transmitidos en cookies `HttpOnly`.
* **Listas de Seguimiento:** Organización personalizada de películas en estados "Pendiente" y "Vista".
* **Reseñas:** Publicación de reseñas únicas por usuario y calificaciones por estrellas.

## Stack Tecnológico
**Arquitectura:** Monorepositorio (workspaces de npm / carpeta raíz con frontend y backend).
* **Frontend:** React (construido con Vite), TypeScript, Tailwind CSS.
* **Backend:** Node.js, Express, TypeScript.
* **Base de Datos & ORM:** MySQL, Prisma.
* **Testing:** Vitest (runner global), Supertest (API del backend), React Testing Library (componentes del frontend).
* **IA:** Integración con Context7 MCP.

## Estructura del Proyecto
El proyecto se divide en dos aplicaciones principales dentro del monorepositorio:
* `/backend`: Maneja la API, controladores, configuración de Prisma, middlewares de autenticación/error y validación con Zod.
* `/frontend`: Contiene la UI en React, páginas principales, hooks personalizados, y centraliza los servicios HTTP.

## Estado del Desarrollo
El proyecto utiliza un enfoque de Desarrollo Guiado por Especificaciones (Spec-Driven Development) y cuenta con la mayoría de sus módulos implementados:
* ✅ Configuración del monorepo, backend y frontend.
* ✅ Autenticación, cookies y base de datos de usuarios.
* ✅ Endpoints de listas de seguimiento y sistema de reseñas.
* ✅ Proxy seguro para la API de TMDB.
* ✅ Sistema avanzado de búsqueda, sugerencias y autocompletado.
* ✅ Validación estricta de entradas y políticas de contraseñas de seguridad.
