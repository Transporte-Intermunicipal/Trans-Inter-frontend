# Trans-Inter-frontend

Aplicación web (SPA) desarrollada con **React 18** y **Vite** para la plataforma **Trans-Inter**, un sistema web de transporte intermunicipal de pasajeros que permite consultar rutas y horarios, reservar sillas, comprar tiquetes, gestionar cancelaciones y reembolsos, y administrar rutas, despachos y operación según el rol del usuario.

Este repositorio contiene la interfaz de usuario, el enrutamiento, el manejo de estado global, los servicios de consumo de la API REST mediante Fetch API y las vistas para pasajeros, operadores y administradores.

## ¿Para qué sirve este repositorio?

El frontend constituye la capa cliente de Trans-Inter y se encarga de:

- **Consulta pública de viajes:** búsqueda de rutas y horarios por origen, destino y fecha, visualización de sillas disponibles y consulta de paradas informativas.
- **Cuentas y autenticación:** registro de pasajeros, inicio de sesión, recuperación de contraseña y control de acceso por roles (`pasajero`, `operador`, `administrador`).
- **Reservas y compra de tiquetes:** selección de hasta 5 sillas con reserva temporal de 10 minutos, registro de datos de pasajeros y flujo de pago en línea (tarjeta o PSE).
- **Mis tiquetes y cancelaciones:** consulta de compras y tiquetes del usuario, vista previa del porcentaje y valor de reembolso según anticipación y confirmación de cancelación.
- **Administración y operación:** gestión de terminales, rutas, paradas, buses, conductores, programación de viajes y apoyo operativo según permisos.

## Tecnologías utilizadas

| Tecnología | Propósito |
|---|---|
| React 19 | Construcción de la interfaz de usuario (SPA) |
| Vite 8 | Empaquetador y servidor de desarrollo |
| React Router | Enrutamiento y navegación de vistas (`react-router-dom`) |
| Zustand | Manejo de estado global de la aplicación |
| Tailwind CSS | Estilos y diseño de interfaz (integrado vía `@tailwindcss/vite`) |
| Oxlint | Análisis estático y revisión de código (`npm run lint`) |
| Fetch API (nativa) | Consumo de servicios y endpoints del backend |
| Node.js / npm | Entorno de ejecución y gestión de paquetes |

## Estructura del ecosistema

El frontend forma parte del ecosistema de tres repositorios de la organización **Transporte-Intermunicipal**.

Para garantizar coherencia en rutas relativas, scripts y entorno local, los repositorios deben ubicarse al mismo nivel:

```text
Transporte-Intermunicipal/
├── Trans-Inter-backend/   # API REST, lógica de negocio y migraciones
├── Trans-Inter-frontend/  # Aplicación web cliente (este repositorio)
└── Trans-Inter-infra/     # Infraestructura y orquestación Docker

```

### Clonación del ecosistema

Si todavía no tienes los repositorios del proyecto, puedes utilizar el script de clonación disponible en `Trans-Inter-infra`:

```bash
cd Trans-Inter-infra
bash scripts/clone-repos.sh

```

## Requisitos previos

Antes de ejecutar el frontend, asegúrate de contar con:

* **Git** (2.30 o superior).
* **Node.js** (versión LTS recomendada) y **npm**.
* Acceso a la API de `Trans-Inter-backend` (y a `Trans-Inter-infra` si levantarás la base de datos localmente con Docker).

## Configuración del entorno local

### 1. Clonar los repositorios

Ubícate en la carpeta raíz del ecosistema y asegúrate de tener los repositorios necesarios disponibles.

### 2. Configurar las variables de entorno

Desde la raíz de `Trans-Inter-frontend`, crea el archivo `.env` tomando como referencia la plantilla:

```bash
cp .env.example .env

```

Configura la URL base del backend en `.env`:

```env
VITE_API_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)

```

> **Importante:** No compartas ni subas el archivo `.env` al repositorio. Utiliza únicamente configuración local de desarrollo.

### 3. Levantar el backend y la base de datos (si aplica en local)

Si vas a probar contra tu instancia local del backend y PostgreSQL, revisa los repositorios `Trans-Inter-infra` y `Trans-Inter-backend` para levantar Docker, aplicar migraciones de Alembic y ejecutar la carga inicial de datos (`seed`).

### 4. Instalar dependencias

Desde la raíz de `Trans-Inter-frontend`, instala los paquetes del proyecto:

```bash
npm install

```

### 5. Iniciar el servidor de desarrollo

Ejecuta el servidor de Vite:

```bash
npm run dev

```

### 6. Generar compilación de producción

Para verificar que el proyecto compila sin errores:

```bash
npm run build

```

Y para previsualizar el build generado:

```bash
npm run preview

```

## Estructura del repositorio

```text
Trans-Inter-frontend/
├── public/                 # Archivos estáticos públicos (favicon, logos)
├── src/
│   ├── api/                # Cliente Fetch API y módulos de endpoints (auth, viajes, reservas, tiquetes, pagos, admin)
│   ├── assets/             # Recursos estáticos internos
│   │   └── img/            # Imágenes e íconos del proyecto
│   ├── components/         # Componentes reutilizables
│   │   ├── common/         # Botones, modales, alertas, loaders, inputs
│   │   ├── layout/         # Navbar, sidebar, footer, layouts por rol
│   │   ├── viajes/         # Tarjetas de viaje, filtros, mapa de sillas, itinerario de paradas
│   │   ├── reservas/       # Formulario de pasajeros, temporizador de reserva
│   │   └── tiquetes/       # Tarjeta de tiquete, resumen de cancelación y reembolso
│   ├── hooks/              # Custom hooks (temporizador de reserva, sesión, filtros)
│   ├── pages/              # Vistas principales agrupadas por flujo o rol
│   │   ├── auth/           # Login, registro, recuperar contraseña
│   │   ├── publico/        # Búsqueda de viajes, detalle de viaje y selección de sillas
│   │   ├── pasajero/       # Checkout/pago, mis compras, mis tiquetes y cancelaciones
│   │   └── gestion/        # Panel de administración/operación (rutas, viajes, flota)
│   ├── routes/             # Definición de rutas (React Router v6) y guardas por rol
│   ├── store/              # Estado global con Zustand (sesión/usuario, reserva activa)
│   ├── utils/              # Helpers (formato COP, fechas en America/Bogota, validaciones)
│   ├── App.css             # Estilos globales de aplicación
│   ├── App.jsx             # Componente raíz y configuración de rutas
│   ├── index.css           # Directivas de Tailwind CSS y estilos base
│   └── main.jsx            # Punto de entrada de React y Vite
│
├── .env.example            # Plantilla de variables de entorno
├── .gitignore
├── eslint.config.js
├── index.html
├── package.json
├── vite.config.js
└── README.md

```

*Nota: Esta es la estructura inicial definida para arrancar el desarrollo del cliente y se irá completando a medida que avancen los issues y Pull Requests.*

## Convenciones y seguridad

Para mantener la calidad y consistencia del código, todos los colaboradores deben seguir las normas establecidas por la organización:

* Consulta la [Guía de Contribución](https://github.com/Transporte-Intermunicipal/.github/blob/main/CONTRIBUTING.md) y el [Código de Conducta](https://github.com/Transporte-Intermunicipal/.github/blob/main/CODE_OF_CONDUCT.md).
* Utiliza las convenciones de ramas establecidas (`main` y `develop`).
* Sigue el estándar **Conventional Commits** para los mensajes de confirmación y títulos de Pull Request.
* Realiza los cambios mediante ramas de trabajo y Pull Requests.
* Muestra las fechas y horarios de viajes en zona horaria de Colombia (`America/Bogota`) y los valores monetarios en pesos colombianos (`COP`).
* No subas archivos `.env`, tokens, credenciales ni información sensible.
* En el cliente no almacenes datos sensibles de pago (como números de tarjeta o códigos de seguridad).

## Relación con los demás repositorios

| Repositorio | Responsabilidad |
| --- | --- |
| `Trans-Inter-backend` | API REST, lógica de negocio y persistencia de datos |
| `Trans-Inter-frontend` | Interfaz web y experiencia de usuario |
| `Trans-Inter-infra` | Infraestructura, Docker Compose, scripts y documentación arquitectónica |
| `.github` | Plantillas, convenciones y normas compartidas de la organización |

---

**Trans-Inter** — Plataforma de Transporte Intermunicipal.
