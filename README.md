# MyDoctor — Smart Healthcare Appointment & Clinical AI Platform

[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.2.0-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Java](https://img.shields.io/badge/Java-17-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![React](https://img.shields.io/badge/React-18.2-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Spring AI](https://img.shields.io/badge/Spring_AI-Groq_LLM-00A67E?style=flat-square&logo=openai&logoColor=white)](https://spring.io/projects/spring-ai)
[![Bucket4j](https://img.shields.io/badge/Rate_Limiting-Bucket4j_8.7-2563EB?style=flat-square)](https://bucket4j.com/)
[![Razorpay](https://img.shields.io/badge/Payments-Razorpay_SDK-0C2340?style=flat-square&logo=razorpay&logoColor=white)](https://razorpay.com/)
[![JWT](https://img.shields.io/badge/Security-JWT_HS256-111827?style=flat-square&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)

**MyDoctor** is a full-stack healthcare scheduling, telemedicine triage, and clinical administration platform built with **Spring Boot 3.2 (Java 17)** and **React 18**. It connects patients, medical specialists, and platform administrators through a unified dark-ember and frosted-glass interface featuring **Spring AI clinical triage** (Groq LLM), an interactive **3D assistant companion**, **Bucket4j login rate limiting**, **Spring Cache** context acceleration, **Razorpay** cryptographic payment verification, and strict role-based governance.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Core Capabilities](#core-capabilities)
  - [1. Patient Portal](#1-patient-portal)
  - [2. Doctor Practice Portal](#2-doctor-practice-portal)
  - [3. AI Health Assistant & Context Caching](#3-ai-health-assistant--context-caching)
  - [4. Platform Administration & Governance](#4-platform-administration--governance)
  - [5. Security, Rate Limiting & Data Integrity](#5-security-rate-limiting--data-integrity)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Local Development Setup](#local-development-setup)
  - [1. MySQL Database](#1-mysql-database)
  - [2. Spring Boot Backend](#2-spring-boot-backend)
  - [3. React Frontend](#3-react-frontend)
- [Administrator Bootstrapping & Onboarding](#administrator-bootstrapping--onboarding)
- [REST API Reference](#rest-api-reference)
- [Configuration & Environment Variables](#configuration--environment-variables)
- [License](#license)

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client ["Frontend SPA (React 18 + Framer Motion)"]
        Landing["Full-Screen Crossfade Video Hero"]
        AuthUI["Frosted-Glass Auth (Login / Register)"]
        PatientUI["Patient Portal & 3D AI Companion"]
        DoctorUI["Doctor Practice & Slot Console"]
        AdminUI["Admin Governance & Financial Audit"]
        ApiClient["Axios Client + JWT Bearer Interceptor"]
    end

    subgraph Server ["Backend API (Spring Boot 3.2 + Java 17)"]
        RateLimit["Bucket4j Login Rate Limiter (5 req / 10 min)"]
        SecFilter["Spring Security 6 + Stateless JWT Filter"]
        RestLayer["REST Controllers"]
        ServiceLayer["Transactional Domain Services"]
        CacheLayer["Spring Cache (Doctors & Active Appointments)"]
        AiEngine["Spring AI Triage + Heuristic Clinical Fallback"]
        RzpVerify["Razorpay Order & HMAC Signature Verifier"]
        JpaLayer["Spring Data JPA / Hibernate (JOIN FETCH)"]
    end

    subgraph External ["Persistence & External Providers"]
        MySQL[("MySQL 8 RDBMS")]
        Groq["Groq Cloud OpenAI-Compatible API"]
        Razorpay["Razorpay Payment Gateway"]
    end

    Landing --> AuthUI
    AuthUI --> ApiClient
    PatientUI --> ApiClient
    DoctorUI --> ApiClient
    AdminUI --> ApiClient
    ApiClient -->|HTTPS / JSON| SecFilter
    SecFilter --> RateLimit
    RateLimit --> RestLayer
    RestLayer --> ServiceLayer
    ServiceLayer --> CacheLayer
    CacheLayer --> JpaLayer
    ServiceLayer --> AiEngine
    ServiceLayer --> RzpVerify
    ServiceLayer --> JpaLayer
    JpaLayer --> MySQL
    AiEngine -->|REST| Groq
    RzpVerify -->|Order & HMAC Check| Razorpay
```

---

## Core Capabilities

### 1. Patient Portal
- **Specialist Discovery**: Search verified practitioners by name, clinic address, or medical specialization over an optical frosted-glass directory.
- **Clinic & Home-Visit Booking**: Book scheduled in-clinic time slots or request doorstep home visits (for doctors who enable home consultations).
- **Verified Patient Ratings**: Doctors display only real ratings aggregated from completed consultations (`No ratings yet` until rated). Patients can submit a 1–5 star rating and review exclusively after an appointment reaches `COMPLETED` status.
- **Razorpay Checkout**: Upfront consultation fee checkout verified server-side via HMAC SHA-256 signature validation before confirming the booking.
- **Comprehensive Health Record**: Track blood group, height, weight, live BMI, allergies, past conditions, current medications, emergency contacts, a ledger of previously consulted specialists, and a daily wellness checklist.

### 2. Doctor Practice Portal
- **Practice & Fee Configuration**: Full-bleed clinical profile editor for specialization, qualifications, experience, bio, clinic address, clinic fee, home-visit fee, and home-visit availability toggle.
- **Smart Slot & Bulk Schedule Generator**:
  - **Single Slot Creation**: Dynamically pre-fills the next upcoming 30-minute time boundary from the live clock (rolling automatically to tomorrow when late at night) and blocks past-time creation on both client and server.
  - **Bulk Slot Generator**: Generates 15-, 20-, 30-, 45-, or 60-minute slots across multi-day ranges while automatically skipping elapsed hours on the current date.
  - **Slot Controls**: Block or delete unbooked slots while protecting active `BOOKED` slots.
- **Appointment Workflow**: Review incoming patient requests, confirm bookings, reject with clinical explanation, or mark visits `COMPLETED` with doctor notes.

### 3. AI Health Assistant & Context Caching
- **Interactive 3D Assistant**: Dedicated assistant workspace pairing a live chat interface with a reactive WebGL/Canvas 3D companion whose expressions and posture respond to conversation context.
- **Intent-Driven Clinical Triage**: Connects to Groq (`openai/gpt-oss-120b`) through Spring AI to perform symptom triage, differential condition overview, emergency flagging, verified specialist matching, and upcoming appointment checks — backed by a deterministic clinical fallback engine if external AI connectivity is unavailable.
- **Zero-N+1 In-Memory Caching (`Spring Cache`)**:
  - `verifiedDoctorsCatalog` (shared across patients) and `patientActiveAppointments` (per patient) are loaded with single-query `JOIN FETCH` repositories and cached as immutable DTOs.
  - Follow-up chat turns execute **zero chatbot SQL queries** and hold no HikariCP database connections open during external LLM network calls.
  - Write-through `@CacheEvict` hooks immediately invalidate affected cache entries whenever an appointment, rating, doctor profile, or verification status changes.

### 4. Platform Administration & Governance
- **Real-Data Executive Telemetry**: Live KPI cards and revenue/booking velocity charts derived strictly from actual MySQL appointments and settled Razorpay transactions (zero synthetic baseline padding), plus CSV report export.
- **Strict Data Ownership**: Administrators govern platform access (inspecting profiles, verifying or rejecting medical licenses, activating/suspending accounts, deleting test/spam accounts, and auditing appointments) without editing other users' personal or clinical profile data.
- **Settled Financial Ledger**: Tracks only signature-verified `PAID` Razorpay settlements linked to booked appointments — abandoned checkout popups are never persisted as false pending transactions.

### 5. Security, Rate Limiting & Data Integrity
- **Stateless JWT Authentication**: HS256 signed tokens (`jjwt 0.12.3`), BCrypt password hashing, and `@PreAuthorize` role guards (`PATIENT`, `DOCTOR`, `ADMIN`).
- **Bucket4j Login Rate Limiting**: Enforces a strict **5 requests per 10 minutes** token bucket per client IP exclusively on `POST /api/auth/login`, returning HTTP `429 Too Many Requests` with `Retry-After` and `X-Rate-Limit-Remaining` headers.
- **Hardened Admin Onboarding**:
  - Public `POST /api/auth/register` explicitly blocks `Role.ADMIN` self-registration.
  - Initial Super-Admin is seeded idempotently via environment configuration only when zero `ADMIN` accounts exist.
  - Additional administrators are onboarded exclusively via JWT-protected `POST /api/admin/register-admin` with audit logging.
  - Built-in lockout guards prevent any administrator from deleting or deactivating their own active session or the last active `ADMIN` account.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Backend Core** | Java 17, Spring Boot 3.2.0, Spring Web, Spring Data JPA (Hibernate 6), Spring Validation, Spring Cache, Lombok |
| **Security & Rate Limiting** | Spring Security 6, JJWT 0.12.3 (HS256), BCrypt, Bucket4j Core 8.7.0 |
| **AI Integration** | Spring AI (`spring-ai-openai-spring-boot-starter` 0.8.1), Groq OpenAI-Compatible Endpoint (`openai/gpt-oss-120b`) |
| **Database** | MySQL 8.0+ |
| **Payments** | Razorpay Java SDK 1.4.6, Razorpay Checkout.js |
| **Frontend** | React 18.2, React Router v6, Axios, Framer Motion 13, Lucide React, date-fns, React Hot Toast, React CountUp |
| **Design System** | Custom Dark-Ember & Optical Frosted-Glass CSS (`Inter` & `Inter Tight` typography, responsive layout tokens) |

---

## Repository Structure

```text
MyDoctor---Project-2-main/
├── README.md
├── .gitignore
├── mydoctor-backend/
│   └── mydoctor/
│       ├── pom.xml
│       └── src/main/
│           ├── java/com/mydoctor/
│           │   ├── MyDoctorApplication.java
│           │   ├── config/
│           │   │   ├── CacheConfig.java              # Spring Cache & scheduling setup
│           │   │   ├── DataInitializer.java          # Idempotent Super-Admin bootstrap & order cleanup
│           │   │   ├── RazorpayConfig.java           # Razorpay client bean
│           │   │   └── SecurityConfig.java           # Stateless JWT security filter chain & CORS
│           │   ├── controller/                       # Auth, Patient, Doctor, Slot, Appointment, Payment, Admin
│           │   ├── dto/                              # Validated request & response payloads
│           │   ├── entity/                           # User, PatientProfile, DoctorProfile, TimeSlot, Appointment, Payment
│           │   ├── enums/                            # Role, AppointmentStatus, AppointmentType, SlotStatus, PaymentStatus
│           │   ├── exception/                        # GlobalExceptionHandler (400, 401, 403, 404, 429, 500)
│           │   ├── repository/                       # Spring Data JPA repositories with JOIN FETCH queries
│           │   ├── security/                         # JwtUtils, JwtAuthenticationFilter, LoginRateLimiterService
│           │   └── service/                          # ChatbotContextCacheService & domain service implementations
│           └── resources/
│               └── application.properties
└── mydoctor-frontend/
    └── mydoctor-frontend/
        ├── package.json
        ├── public/                                   # Static assets, custom MD+ brand icon & 3D scene backdrops
        └── src/
            ├── App.js                                # Route tree, role-protected guards & toast configuration
            ├── components/
            │   ├── auth/                             # Centered frosted-glass AuthGlassLayout
            │   ├── landing/                          # Seamless dual-video crossfade DNA helix hero components
            │   ├── patient/Interactive3DRobot.js     # Expressive 3D assistant companion
            │   └── shared/                           # SolvaneLogo (MD+ mark) & smoked-glass Sidebar
            ├── context/AuthContext.js                # Persistent JWT session state
            ├── pages/
            │   ├── LandingPage.js
            │   ├── LoginPage.js
            │   ├── RegisterPage.js
            │   ├── patient/                          # PatientDashboard, FindDoctors, MyAppointments, PatientProfile, PatientAssistantPage
            │   ├── doctor/                           # DoctorDashboard, DoctorAppointments, ManageSlots, DoctorProfile
            │   └── admin/                            # AdminDashboard, AdminUsers, AdminDoctors, AdminAppointments, AdminPayments, AdminSettings
            ├── services/api.js                       # Centralized Axios client & endpoint bindings
            └── utils/exportCsv.js                    # Client-side CSV audit exporter
```

---

## Prerequisites

- **JDK 17+** (`java -version`)
- **Apache Maven 3.8+** (`mvn -version`) or IntelliJ IDEA bundled Maven
- **Node.js 18+** and **npm 9+** (`node -v`, `npm -v`)
- **MySQL Server 8.0+** running on `localhost:3306`
- **Razorpay Test API Keys** ([Razorpay Dashboard](https://dashboard.razorpay.com/))
- **Groq API Key** ([Groq Console](https://console.groq.com/))

---

## Local Development Setup

### 1. MySQL Database

Create the database in MySQL:

```sql
CREATE DATABASE IF NOT EXISTS mydatabase CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Hibernate (`spring.jpa.hibernate.ddl-auto=update`) automatically creates and updates all schema tables on startup.

### 2. Spring Boot Backend

1. Navigate to the backend directory:
   ```bash
   cd mydoctor-backend/mydoctor
   ```
2. Supply your credentials via environment variables (recommended) or `src/main/resources/application.properties`:
   ```properties
   server.port=8080

   spring.datasource.url=${DB_URL:jdbc:mysql://localhost:3306/mydatabase}
   spring.datasource.username=${DB_USERNAME:root}
   spring.datasource.password=${DB_PASSWORD:YOUR_MYSQL_PASSWORD}

   app.jwt.secret=${JWT_SECRET:YOUR_BASE64_256_BIT_SECRET}
   app.jwt.expiration-ms=86400000
   app.cors.allowed-origins=${CORS_ORIGINS:http://localhost:3000}

   razorpay.key.id=${RAZORPAY_KEY_ID:YOUR_RAZORPAY_KEY_ID}
   razorpay.key.secret=${RAZORPAY_KEY_SECRET:YOUR_RAZORPAY_KEY_SECRET}

   spring.ai.openai.base-url=${AI_BASE_URL:https://api.groq.com/openai}
   spring.ai.openai.api-key=${AI_API_KEY:YOUR_GROQ_API_KEY}
   spring.ai.openai.chat.options.model=openai/gpt-oss-120b

   app.admin.bootstrap.enabled=${ADMIN_BOOTSTRAP_ENABLED:true}
   app.admin.bootstrap.name=${ADMIN_NAME:Platform Administrator}
   app.admin.bootstrap.email=${ADMIN_EMAIL:admin@mydoctor.com}
   app.admin.bootstrap.password=${ADMIN_PASSWORD:Admin@123}
   app.admin.bootstrap.phone=${ADMIN_PHONE:+91 98765 43210}

   app.chatbot.cache-ttl-ms=${CHATBOT_CACHE_TTL_MS:600000}
   app.rate-limit.login.max-requests=${LOGIN_RATE_LIMIT_MAX:5}
   app.rate-limit.login.window-minutes=${LOGIN_RATE_LIMIT_WINDOW_MINUTES:10}
   ```
3. Run the backend (via IntelliJ IDEA `MyDoctorApplication` or Maven CLI):
   ```bash
   mvn clean spring-boot:run
   ```
   The API starts at `http://localhost:8080`.

### 3. React Frontend

1. Open a second terminal in the React app folder:
   ```bash
   cd mydoctor-frontend/mydoctor-frontend
   ```
2. Install packages and start the development server:
   ```bash
   npm install
   npm start
   ```
   The frontend opens at `http://localhost:3000` and proxies `/api/*` requests to `http://localhost:8080`.

3. Build for production deployment:
   ```bash
   npm run build
   ```

---

## Administrator Bootstrapping & Onboarding

1. **First Startup Bootstrap**: When the database contains zero `ADMIN` users, `DataInitializer` automatically provisions the initial Super-Admin configured by `ADMIN_EMAIL` / `ADMIN_PASSWORD` (default local fallback: `admin@mydoctor.com` / `Admin@123`).
2. **Registering Additional Administrators**:
   - Log in as an existing `ADMIN` and use the **Register Admin** action in `/admin/users`, or call `POST /api/admin/register-admin` with `Authorization: Bearer <admin-jwt>`:
     ```json
     {
       "fullName": "Operations Administrator",
       "email": "ops.admin@mydoctor.com",
       "password": "StrongPassword@123",
       "phone": "+91 9876543210"
     }
     ```

---

## REST API Reference

### Authentication (`/api/auth`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/auth/register` | Self-register as `PATIENT` or `DOCTOR` (`ADMIN` blocked) | Public |
| `POST` | `/api/auth/login` | Authenticate & issue JWT (Bucket4j limited: 5 req / 10 min) | Public |

### Doctors (`/api/doctors` & `/api/doctor`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/doctors/list` | List verified active doctors with aggregated ratings | Public |
| `GET` | `/api/doctors/search?keyword={kw}` | Search verified doctors by name or specialization | Public |
| `GET` | `/api/doctors/specialization?name={spec}` | Filter verified doctors by specialization | Public |
| `GET` | `/api/doctor/profile` | Fetch authenticated doctor's practice profile | `DOCTOR` |
| `PUT` | `/api/doctor/profile` | Update practice details, fees & home-visit availability | `DOCTOR` |
| `GET` | `/api/doctor/dashboard` | Fetch doctor appointment KPI counts | `DOCTOR` |

### Time Slots (`/api/slots`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/slots/available?doctorId={id}&date={yyyy-MM-dd}` | List upcoming available slots (filters elapsed times today) | Authenticated |
| `GET` | `/api/slots/my?date={yyyy-MM-dd}` | List doctor's own slots for a date | `DOCTOR` |
| `POST` | `/api/slots` | Create a single future time slot | `DOCTOR` |
| `POST` | `/api/slots/bulk` | Bulk-generate future time slots across a date range | `DOCTOR` |
| `PATCH` | `/api/slots/{id}/block` | Block an unbooked slot | `DOCTOR` |
| `DELETE` | `/api/slots/{id}` | Delete an unbooked slot | `DOCTOR` |

### Appointments (`/api/appointments`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/appointments/book` | Book a clinic or home-visit appointment & link payment | `PATIENT` |
| `GET` | `/api/appointments/my/patient` | List logged-in patient's appointments | `PATIENT` |
| `PATCH` | `/api/appointments/{id}/cancel` | Cancel an upcoming appointment & release time slot | `PATIENT` |
| `PATCH` | `/api/appointments/{id}/rate` | Submit 1–5 star rating & review on a `COMPLETED` visit | `PATIENT` |
| `GET` | `/api/appointments/my/doctor` | List logged-in doctor's appointments | `DOCTOR` |
| `GET` | `/api/appointments/my/doctor/pending` | List pending confirmation queue for doctor | `DOCTOR` |
| `PATCH` | `/api/appointments/{id}/confirm` | Confirm a pending appointment | `DOCTOR` |
| `PATCH` | `/api/appointments/{id}/reject` | Reject a pending appointment with reason & release slot | `DOCTOR` |
| `PATCH` | `/api/appointments/{id}/complete` | Complete a confirmed appointment with clinical notes | `DOCTOR` |

### Patient Profile & AI Assistant (`/api/patient`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/patient/profile` | Fetch extended health record & vitals | `PATIENT` |
| `PUT` | `/api/patient/profile` | Update vitals, past diseases, medications & contacts | `PATIENT` |
| `GET` | `/api/patient/dashboard` | Fetch patient dashboard summary metrics | `PATIENT` |
| `POST` | `/api/patient/chatbot/message` | Send message to cached Spring AI triage assistant | `PATIENT` |

### Payments (`/api/payments`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/payments/create-order` | Create Razorpay order ID for checkout modal | `PATIENT` |
| `POST` | `/api/payments/verify` | Verify HMAC signature & persist `PAID` settlement | `PATIENT` |

### Administration (`/api/admin`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/admin/stats` | Live platform KPIs, real revenue & booking trends | `ADMIN` |
| `GET` | `/api/admin/users` | Filter & search users directory | `ADMIN` |
| `POST` | `/api/admin/users` | Provision a user account | `ADMIN` |
| `POST` | `/api/admin/register-admin` | Onboard a new `ADMIN` with audit log | `ADMIN` |
| `PATCH` | `/api/admin/users/{id}/toggle-status` | Activate/suspend account (with last-admin guard) | `ADMIN` |
| `DELETE` | `/api/admin/users/{id}` | Delete account (with self & last-admin guard) | `ADMIN` |
| `GET` | `/api/admin/doctors` | List practitioners roster & verification statuses | `ADMIN` |
| `PATCH` | `/api/admin/doctors/{id}/verification` | Approve or reject a doctor's medical license | `ADMIN` |
| `PATCH` | `/api/admin/doctors/{id}/toggle-status` | Toggle doctor account active state | `ADMIN` |
| `GET` | `/api/admin/appointments` | Audit & filter system-wide appointments | `ADMIN` |
| `PATCH` | `/api/admin/appointments/{id}/status` | Administrative status override | `ADMIN` |
| `DELETE` | `/api/admin/appointments/{id}` | Delete appointment & restore slot availability | `ADMIN` |
| `GET` | `/api/admin/payments` | List verified `PAID` Razorpay settlements | `ADMIN` |

---

## Configuration & Environment Variables

| Variable | Purpose | Default |
|---|---|---|
| `DB_URL` | MySQL JDBC URL | `jdbc:mysql://localhost:3306/mydatabase` |
| `DB_USERNAME` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | *(configured locally)* |
| `JWT_SECRET` | Base64 256-bit key for HS256 JWT signing | *(preconfigured local key)* |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000` |
| `RAZORPAY_KEY_ID` | Razorpay key ID | *(your test/live key ID)* |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret for HMAC verification | *(your key secret)* |
| `AI_BASE_URL` | OpenAI-compatible LLM base URL | `https://api.groq.com/openai` |
| `ADMIN_BOOTSTRAP_ENABLED` | Enable initial Super-Admin seeding when 0 admins exist | `true` |
| `ADMIN_NAME` | Bootstrapped Super-Admin full name | `Platform Administrator` |
| `ADMIN_EMAIL` | Bootstrapped Super-Admin email | `admin@mydoctor.com` |
| `ADMIN_PASSWORD` | Bootstrapped Super-Admin password | `Admin@123` |
| `ADMIN_PHONE` | Bootstrapped Super-Admin phone | `+91 98765 43210` |
| `CHATBOT_CACHE_TTL_MS` | Safety TTL refresh interval for AI caches (ms) | `600000` (10 min) |
| `LOGIN_RATE_LIMIT_MAX` | Max login requests allowed per window (Bucket4j) | `5` |
| `LOGIN_RATE_LIMIT_WINDOW_MINUTES` | Login rate-limit window duration in minutes | `10` |
| `REACT_APP_API_URL` | Optional frontend API base URL override | `""` *(uses dev proxy)* |

---

## License

Released under the MIT License.
