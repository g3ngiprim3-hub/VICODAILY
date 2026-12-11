# VICO DAILY — Estado del Proyecto

## 1. Stack y Librerías Instaladas
- **Core & Runtime**: React 19.0.1, React-DOM 19.0.1, TypeScript 7.0.2, Vite 8.3.0 (`@vitejs/plugin-react`).
- **Estilos & UI**: Tailwind CSS v4 (`@tailwindcss/vite`), motion 12.23.24, Lucide React 0.546.0.
- **Backend & Cloud**: Firebase SDK 13.4.0 (Auth + Firestore), Express 4.21.2.
- **IA & Motor Local**: `@google/genai` 2.4.0, fallback multi-API (OpenAI, Claude, DeepSeek) y WebGPU/WASM local.
- **Tooling & PWA**: PWA Service Worker, Manifest, ESLint 10 (`@firebase/eslint-plugin-security-rules`), tsx 4.21.

## 2. Árbol de Archivos y Función de Cada Uno
- `/index.html` & `/src/main.tsx`: Entry point HTML (fuentes Google, PWA) y bootstrap de React 19.
- `/package.json`, `/tsconfig.json`, `/vite.config.ts`: Configuración del runtime, compilador y build Vite.
- `/metadata.json`, `/firestore.rules`, `/firebase-blueprint.json`: Permisos y reglas de seguridad de datos.
- `/public/`: `manifest.json` (PWA), `sw.js` (caché offline y alarmas) y assets de iconos.
- `/src/App.tsx`: Orquestador principal, estado global, ruteo por secciones, modales y sincronización.
- `/src/types.ts`: Tipos TypeScript completos (dominio, notas, hojas de cálculo, IA, roles y DB).
- `/src/index.css`: Sistema semántico de 4 temas, variables CSS `--vico-*` y animaciones 3D.
- `/src/assets/images/`: Banners predefinidos (`crystal`, `oled`, `console`).
- `/src/components/`:
  - `TopNavBar.tsx` / `SwitchDock.tsx`: Cabecera (reloj/ticker/airgap) y dock inferior flotante Switch 2.
  - `DashboardView.tsx` / `WelcomeScreen.tsx`: Tablero resumen y pantalla de bienvenida multilingüe.
  - `NotesView.tsx` / `FloatingNotesLayer.tsx` / `AttachmentsPanel.tsx`: Cuaderno de notas (adjuntos/fijados), ventanas flotantes y panel de adjuntos (imágenes comprimidas, PDF ligeros, notas de voz y enlaces).
  - `AlarmsView.tsx` / `HolographicAlarmModal.tsx` / `WheelPicker.tsx`: Alarmas, modal 3D y selector iOS.
  - `VoiceDiamondView.tsx` / `VicoLogo.tsx`: Reconocimiento por voz Diamante y logotipo interactivo.
  - `BrainSpreadsheets.tsx` / `DynamicSpreadsheetChart.tsx`: Hojas de cálculo con fórmulas y gráficos SVG.
  - `BrainMindMap.tsx` / `EmbeddedMindMapEditor.tsx`: Mapas mentales interactivos y vinculación a celdas.
  - `BrainAgentChat.tsx` / `BrainMultiApiPanel.tsx`: Chat de agente autónomo y gestión de proveedores de IA.
  - `CollaborationView.tsx` / `TeamChatFloatingWidget.tsx`: Salas compartidas Firestore y widget de chat.
  - `LinksRssView.tsx` / `NewsReaderModal.tsx`: Marcadores web, lector de noticias RSS y modo lectura.
  - `SandboxView.tsx`: Entorno aislado de prototipado y ejecución de mini-apps en vivo.
  - `SettingsView.tsx`, `SettingsGuideBook.tsx`, `SettingsLocalAiPanel.tsx`, `GuideView.tsx`: Configuración global, libro 3D, descarga de modelos locales y manual de usuario.
- `/src/hooks/usePWAInstall.ts`: Hook para captura de evento e instalación nativa de la PWA.
- `/src/data/`: `i18n.ts` (es/en/zh), `mindmapTemplates.ts` (plantillas), `seedData.ts` (semillas demo), `spreadsheetCharts.ts` (gráficos), `sublemas.ts` (lemas aleatorios).
- `/src/utils/`:
  - `db.ts`: Capa IndexedDB (`vico_daily_db`), snapshots, import/export y puntos de restauración.
  - `airgap.ts`: Interceptores de red para bloqueo estricto de telemetría y aislamiento local.
  - `collabSecurity.ts` / `firebase.ts` / `sync.ts` / `alarmsSync.ts`: Seguridad RBAC, conexión Firestore, sincronización general y motor dedicado de alarmas (`users/{uid}/alarms/{alarmId}` + recurrencias y Snooze) con pruebas en `alarmsSync.test.ts`.
  - `localAi.ts` / `multiApi.ts` / `brainAgent.ts`: Inferencia local WebGPU/WASM, router multi-API y agente.
  - `spreadsheetEngine.ts` / `xlsxExport.ts`: Motor de evaluación de fórmulas y exportador XLSX.
  - `audio.ts` / `nlp.ts` / `notifications.ts`: Síntesis Web Audio, parsing de lenguaje natural y alarmas SW.
  - `core.ts` / `packs.ts` / `attachments.ts`: Utilidades centrales de formato, gestor de paquetes offline y servicio de compresión, cuota y sincronización offline-first de adjuntos.

## 3. Esquema de Almacenamiento Local
- **IndexedDB (`vico_daily_db`, v5)** (todas las tiendas con `{ keyPath: 'id' }`):
  - `notes` (`NoteItem`): Notas con categoría, tags, color, pin, coords flotantes y adjuntos.
  - `reminders` (`ReminderItem`): Recordatorios con fecha/hora ISO local, recurrencia (`once`, `daily`, `weekdays`, `weekly`, `custom`), Snooze, estado completado y adjuntos.
  - `alarms` (`AlarmItem`): Alarmas con repetición (`once`, `daily`, `weekdays`, `weekly`, `custom`), `customDays`, `snoozedUntil`, tono y adjuntos.
  - `attachments` (`StoredAttachmentRecord`, índice `by_target`): Almacén offline dedicado para imágenes comprimidas, PDF ligeros, notas de voz y enlaces vinculados a notas, recordatorios y alarmas.
  - `links` (`LinkItem`) & `rss_feeds` (`RssFeed`): Marcadores y artículos RSS categorizados.
  - `sandbox_checkpoints` (`SandboxCheckpoint`) & `sandbox_library` (`SandboxApp`): Código de mini-apps.
  - `voice_logs` (`VoiceLog`): Historial de comandos de voz e intenciones extraídas.
  - `settings` (`AppSettings`, id `'app_settings'`): Idioma, tema, AirGap, hápticos, auth, roles y configs IA.
  - `collaborators` (`Collaborator`): Lista de colaboradores, canales de contacto y roles.
  - `spreadsheets` (`SpreadsheetDoc`): Libros con hojas, celdas, estilos, bloques y gráficos adjuntos.
  - `mindmaps` (`MindMapDoc`): Mapas mentales con árboles de nodos, coordenadas, forma y color.
  - `restore_points` (`PreSyncRestorePoint`): Snapshots de seguridad previos a sincronización.
  - `team_chat_blobs` (`StoredChatBlob`): Adjuntos binarios (`Blob`) del chat de equipo.
  - `team_chat_checkpoints` (`TeamChatCheckpoint`): Checkpoints congelados de conversaciones.
- **localStorage**:
  - `vico_active_room_id`: ID de sala Firestore activa (fallbacks: `vico_room_id`, `collabSessionId`, etc.).
  - `vico_alarms_backup_v1`: Respaldo espejo local de alarmas y recordatorios sincronizado con IndexedDB (`alarmsSync.ts`).
  - `vico_alarms_pending_v1`: Cola local de mutaciones pendientes (`upsert` / `delete`) cuando el dispositivo está offline, en AirGap o sin sesión verificada.
  - `vico_attachments_pending_v1`: Cola local de sincronización pendiente de adjuntos cuando falta sesión Google, hay AirGap o no hay conexión.
  - `vico_local_model_cache_v1_<modelId>`: JSON con versión, perfil, bytes descargados y fecha de modelo IA.
- **sessionStorage**: `vico_entered`: Valor `'1'` que indica que la pantalla de bienvenida ya fue vista.
- **CacheStorage**: `vico-local-ai-models-v1` (metadatos `.meta.json` de pesos de modelos locales).

## 4. Reglas de Diseño y Arquitectura Actuales
- **Arquitectura Local-First**: IndexedDB como fuente única de verdad operativa; 100% funcional sin conexión.
- **Privacidad Extrema (AirGap)**: Interceptores a nivel de `window.fetch` y `XMLHttpRequest` para corte de red.
- **Sistema de 4 Temas Semánticos**: `crystal` (vidrio lumínico), `oled` (negro puro), `gamer-pink` y `gamer-blue` gobernados por variables CSS `--vico-*` en `:root` y atributo `[data-theme]`.
- **UI Dock Nintendo Switch 2**: Barra flotante inferior háptica con halo reactivo al cursor y backdrop blur.
- **Capas Flotantes Desacopladas**: Ventanas de notas movibles/redimensionables, modal holográfico 3D y widget de chat.
- **Seguridad y RBAC**: Roles estrictos (`viewer`, `editor`, `guest_admin`) con control granular en cliente y Firestore.
- **Jerarquía Tipográfica**: Outfit (títulos), Plus Jakarta Sans (interfaz), JetBrains Mono (código) y Lora (lectura).
