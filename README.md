# Trans-Inter-frontend

Aplicación web (SPA) desarrollada con **React 19** y **Vite 8** para la plataforma **Trans-Inter**, un sistema web de transporte intermunicipal de pasajeros que permite consultar rutas y horarios con mapas interactivos y visualización 3D, reservar sillas, comprar tiquetes con simulador visual o Mercado Pago Checkout Pro, gestionar cancelaciones y reembolsos, y administrar rutas, despachos y operación según el rol del usuario.

Este repositorio contiene la interfaz de usuario, el enrutamiento, el manejo de estado global, los servicios de consumo de la API REST mediante Fetch API y las vistas para pasajeros, operadores y administradores.

## ¿Para qué sirve este repositorio?

El frontend constituye la capa cliente de Trans-Inter y se encarga de:

- **Consulta pública de viajes:** búsqueda de rutas y horarios por origen, destino y fecha (con opción de ver todas las fechas disponibles), trazado de corredor en mapa (`MapLibre GL`), visor 3D del autobús (`Three.js`), visualización de sillas disponibles y consulta de paradas informativas.
- **Cuentas y autenticación:** registro de pasajeros, verificación obligatoria de correo (`/verificar-email`), inicio de sesión con renovación por *refresh token*, cierre de sesión global, recuperación/cambio de contraseña y control de acceso por roles (`pasajero`, `operador`, `administrador`).
- **Reservas y compra de tiquetes:** selección de hasta 5 sillas con reserva temporal de 10 minutos, checkout dual compatible con simulador visual interno (`/simulador-pago/:referencia`) y **Mercado Pago Checkout Pro** (retorno `?mp_status=...` y verificación activa en pasarela).
- **Mis tiquetes y cancelaciones:** consulta de compras, tiquetes con código QR, pasabordo imprimible en ventana dedicada, vista previa de reembolso según anticipación y confirmación de cancelación.
- **Espacio autenticado y operación/administración:** barra lateral responsiva con iconos representativos y modo colapsable a solo iconos + logo en escritorio, panel operativo (abordaje por QR, radar de flota, fichas de viaje), gestión de catálogo/flota/documentos/paradas y centro administrativo N2 (reportes de ingresos/saldo neto, pagos en revisión, reembolsos, usuarios, parámetros `PAR-*`, política, auditoría y conciliación).

## Tecnologías utilizadas

| Tecnología | Propósito |
|---|---|
| React 19 | Construcción de la interfaz de usuario (SPA) |
| Vite 8 | Empaquetador y servidor de desarrollo |
| React Router 7 | Enrutamiento y navegación de vistas (`react-router-dom`) |
| Zustand 5 | Manejo de estado global de la aplicación |
| Tailwind CSS 4 | Estilos y diseño de interfaz (integrado vía `@tailwindcss/vite`) |
| MapLibre GL | Mapas interactivos de rutas y ubicaciones |
| Three.js | Renderizado 3D del autobús en portal público y explorador |
| Vitest + Testing Library | Pruebas unitarias y de componentes (`npm test`) |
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
# En desarrollo local directo (npm run dev):
VITE_API_URL=http://127.0.0.1:8000/api/v1
# En Docker Compose detrás de Nginx usa /api/v1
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

### 6. Pruebas, lint y compilación de producción

```bash
npm test      # Ejecuta pruebas automatizadas (Vitest + Testing Library)
npm run lint  # Revisa código y reglas React/JS con Oxlint
npm run build # Verifica compilación de producción
npm run preview
```

## Estructura del repositorio

```text
Trans-Inter-frontend/
├── public/                 # Archivos estáticos públicos (favicon, geo.json, icons.svg, models/ 3D)
├── src/
│   ├── api/                # Cliente Fetch API y módulos de endpoints (auth, viajes, reservas, tiquetes, pagos, admin)
│   ├── assets/             # Recursos estáticos internos
│   │   └── img/            # Imágenes oficiales e íconos del proyecto
│   ├── components/         # Componentes reutilizables
│   │   ├── common/         # Logo oficial, alertas, botones de copia y modales
│   │   ├── layout/         # Navbar pública, AppShell con barra lateral colapsable e iconos SVG
│   │   ├── viajes/         # Buscador de viajes, mapas MapLibre, visor 3D Three.js y selector de sillas
│   │   ├── reservas/       # Formulario de pasajeros y temporizador de reserva
│   │   └── tiquetes/       # Pasabordo QR, impresión y modal de cancelación/reembolso
│   ├── hooks/              # Custom hooks (sesión y permisos)
│   ├── pages/              # Vistas principales agrupadas por flujo o rol
│   │   ├── auth/           # Login, registro, verificación de correo, recuperación y cambio de contraseña
│   │   ├── publico/        # Portal inicial, explorador de viajes, detalle y páginas de estado
│   │   ├── pasajero/       # Checkout activo, simulador visual de pago, mis compras, mis tiquetes y mi cuenta
│   │   └── gestion/        # Centro operativo, abordaje, radar, gestión de flota/rutas y administración N2
│   ├── routes/             # Definición de rutas con carga diferida y guardas por rol
│   ├── store/              # Estado global con Zustand (sesión y usuario)
│   ├── test/               # Pruebas unitarias y de UI con Vitest y Testing Library
│   ├── utils/              # Helpers (formato COP, fechas America/Bogota, impresión y validaciones)
│   ├── index.css           # Directivas de Tailwind CSS v4 y estilos base
│   └── main.jsx            # Punto de entrada de React y Vite
│
├── .env.example            # Plantilla de variables de entorno
├── .gitignore
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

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
