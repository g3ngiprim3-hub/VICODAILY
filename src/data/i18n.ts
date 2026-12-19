import type { LangCode } from '../types';

export interface Translations {
  brand: string;
  mainMotto: string;
  airGapOff: string;
  airGapOn: string;
  airGapTooltip: string;
  installApp: string;
  installIOS: string;
  installModalTitle: string;
  installModalDesc: string;
  installInstantBtn: string;
  installInstantUnavailable: string;
  installAlreadyInstalled: string;
  installOptionalLabel: string;
  installStep1: string;
  installStep2: string;
  installStep3: string;
  close: string;
  save: string;
  cancel: string;
  delete: string;
  edit: string;
  create: string;
  search: string;
  all: string;
  today: string;
  back: string;
  print: string;
  share: string;
  readingMode: string;
  standardMode: string;
  newNewsBtn: string;
  newsUpdated: string;
  newsBlockedByAirGap: string;
  viewerReadOnlyBanner: string;
  sincBtn: string;
  sincSyncing: string;
  sincRequiresGoogle: string;
  pullToRefreshHint: string;
  nav: {
    dashboard: string;
    notes: string;
    alarms: string;
    voice: string;
    links: string;
    sandbox: string;
    collab: string;
    guide: string;
    settings: string;
  };
  welcome: {
    subtitle: string;
    googleBtn: string;
    googleSub: string;
    guestBtn: string;
    guestSub: string;
    shuffleMotto: string;
    googleConnecting: string;
    privacyFoot: string;
    privacyPolicyLink: string;
    googleErrUnauthorized: string;
    googleErrDisabled: string;
    googleErrClosed: string;
    googleErrNetwork: string;
    googleErrGeneric: string;
  };
  dashboard: {
    bannerTitle: string;
    customizeBanner: string;
    uploadBanner: string;
    privacyIsolated: string;
    privacyLocal: string;
    syncGuest: string;
    syncConnected: string;
    tasksToday: string;
    pinnedNotes: string;
    activeAlarms: string;
    monthView: string;
    weekView: string;
    moreItems: string;
    dayDetailTitle: string;
    noEventsDay: string;
    quickAddNote: string;
    quickAddReminder: string;
    legendNote: string;
    legendReminder: string;
    legendAlarm: string;
    legendEvent: string;
    selectMonthTitle: string;
    prevYear: string;
    nextYear: string;
    agendaTab: string;
    alarmTab: string;
    reminderTab: string;
    quickDateLabel: string;
    quickTimeLabel: string;
    textColorLabel: string;
    noteColorLabel: string;
    soundTypeLabel: string;
    saveNoteBtn: string;
    saveAlarmBtn: string;
    saveReminderBtn: string;
    openWheelBtn: string;
    hideWheelBtn: string;
  };
  notes: {
    title: string;
    subtitle: string;
    newNote: string;
    hideAllFloating: string;
    showAllFloating: string;
    titlePlaceholder: string;
    contentPlaceholder: string;
    tagsPlaceholder: string;
    categoryLabel: string;
    attachFile: string;
    pinLimitReached: string;
    pinnedSection: string;
    otherSection: string;
    floatBtn: string;
    floatingActive: string;
    enterApp: string;
    minimize: string;
    expand90: string;
    restoreSize: string;
    lockNote: string;
    unlockNote: string;
    desktopPip: string;
    pipModalTitle: string;
    pipModalDesc: string;
    pipLaunchBtn: string;
    androidBridgeTitle: string;
    androidBridgeDesc: string;
    androidBridgeBtn: string;
    emptyState: string;
    dateOptional: string;
  };
  alarms: {
    title: string;
    subtitle: string;
    remindersTab: string;
    alarmsTab: string;
    newAlarm: string;
    newReminder: string;
    wheelLabel: string;
    year: string;
    month: string;
    day: string;
    hour: string;
    minute: string;
    toneLabel: string;
    previewTone: string;
    stopTone: string;
    repeatLabel: string;
    repeatOnce: string;
    repeatDaily: string;
    repeatWeekdays: string;
    repeatWeekly: string;
    repeatCustom: string;
    customDaysLabel: string;
    editAlarm: string;
    editReminder: string;
    saveChanges: string;
    cancelEdit: string;
    snoozeLabel: string;
    snoozedUntil: string;
    loadingLabel: string;
    syncRetry: string;
    testPopup3d: string;
    notifPermission: string;
    notifGranted: string;
    snooze5: string;
    snooze10: string;
    snooze15: string;
    turnOff: string;
    holoHeaderAlarm: string;
    holoHeaderReminder: string;
    wakeLockActive: string;
    emptyAlarms: string;
    emptyReminders: string;
    completed: string;
  };
  voice: {
    title: string;
    subtitle: string;
    studioTab: string;
    commandsTab: string;
    holdToTalk: string;
    listening: string;
    releaseToSend: string;
    floatDiamond: string;
    unfloatDiamond: string;
    pipDiamond: string;
    dragHint: string;
    textFallbackPlaceholder: string;
    processBtn: string;
    recentLogs: string;
    noLogs: string;
    commandsIntro: string;
    tryCommand: string;
    createdConfirmation: string;
    unknownCommand: string;
    ttsReplay: string;
    voiceLangLabel: string;
    intentNote: string;
    intentReminder: string;
    intentAlarm: string;
  };
  links: {
    title: string;
    subtitle: string;
    linksTab: string;
    rssTab: string;
    addLink: string;
    simulateShare: string;
    urlPlaceholder: string;
    titlePlaceholder: string;
    descPlaceholder: string;
    tagsPlaceholder: string;
    autoTagHint: string;
    pocketTitle: string;
    pocketSaved: string;
    addFeed: string;
    feedUrlPlaceholder: string;
    feedNamePlaceholder: string;
    refreshFeeds: string;
    openReader: string;
    emptyLinks: string;
    cachedOffline: string;
  };
  sandbox: {
    title: string;
    subtitle: string;
    chatHubTitle: string;
    iframeNotice: string;
    openDocked: string;
    viewSplit: string;
    viewCode: string;
    viewPreview: string;
    copyCode: string;
    copied: string;
    selectAll: string;
    pasteCode: string;
    saveCheckpoint: string;
    checkpointPlaceholder: string;
    shareHtml: string;
    saveToLibrary: string;
    editorTab: string;
    checkpointsTab: string;
    libraryTab: string;
    restore: string;
    runFullscreen: string;
    downloadHtml: string;
    emptyCheckpoints: string;
    emptyLibrary: string;
    templatesLabel: string;
    openExternal: string;
    loadEmbedded: string;
    airGapBlocked: string;
    pastedOk: string;
    pasteShortcut: string;
  };
  collab: {
    title: string;
    subtitle: string;
    sessionLinkLabel: string;
    copyLink: string;
    newSession: string;
    inviteEmail: string;
    inviteWhatsApp: string;
    screenShareTitle: string;
    startScreenShare: string;
    stopScreenShare: string;
    interactiveBoardTitle: string;
    addStickyBoard: string;
    rbacTitle: string;
    activeRoleLabel: string;
    roleViewer: string;
    roleViewerDesc: string;
    roleEditor: string;
    roleEditorDesc: string;
    roleAdmin: string;
    roleAdminDesc: string;
    addMember: string;
    memberNamePlaceholder: string;
    memberEmailPlaceholder: string;
    broadcastHint: string;
  };
  guide: {
    title: string;
    subtitle: string;
    prev: string;
    next: string;
    stepOf: string;
    goToFeature: string;
  };
  settings: {
    title: string;
    subtitle: string;
    adminOnlyWarning: string;
    langTitle: string;
    langDesc: string;
    themesTitle: string;
    themesDesc: string;
    themeCrystal: string;
    themeOled: string;
    themePink: string;
    themeBlue: string;
    hapticsTitle: string;
    hapticsDesc: string;
    hapticsToggle: string;
    uploadAudio: string;
    pasteBase64: string;
    base64NamePlaceholder: string;
    base64DataPlaceholder: string;
    addBase64Btn: string;
    packsTitle: string;
    packsDesc: string;
    downloadPack: string;
    packCached: string;
    dataTitle: string;
    dataDesc: string;
    exportJson: string;
    importMerge: string;
    importReplace: string;
    wipeBtn: string;
    wipeConfirm1: string;
    wipeConfirm2: string;
    wipeFinalBtn: string;
    restoreTitle: string;
    restoreDesc: string;
    restoreCreateBtn: string;
    restoreEmpty: string;
    restoreBtn: string;
    restoreReasonPreSync: string;
    restoreReasonManual: string;
    restoreSuccess: string;
    restoreCreated: string;
    accountTitle: string;
    switchAccount: string;
    autoSyncMediaTitle: string;
    autoSyncMediaDesc: string;
    autoSyncMediaToggle: string;
  };
  attachments: {
    title: string;
    attachImage: string;
    attachPdf: string;
    recordVoice: string;
    stopRecording: string;
    uploadAudio: string;
    addLink: string;
    urlPlaceholder: string;
    linkTitlePlaceholder: string;
    confirmLink: string;
    preview: string;
    download: string;
    openLink: string;
    remove: string;
    retrySync: string;
    statusLocal: string;
    statusSynced: string;
    statusPending: string;
    statusError: string;
    loading: string;
    empty: string;
    recording: string;
    compressing: string;
    compressedBadge: string;
    errMicUnavailable: string;
    errMicDenied: string;
    syncMediaBtn: string;
    syncMediaConfirmTitle: string;
    syncMediaYes: string;
    syncMediaNo: string;
    syncMediaQueued: string;
  };
  agentSkills: {
    title: string;
    subtitle: string;
    uploadBtn: string;
    limitLabel: string;
    limitReached: string;
    invalidFormat: string;
    activeLabel: string;
    enableAll: string;
    disableAll: string;
    emptyState: string;
    nameLabel: string;
    descLabel: string;
    contentLabel: string;
    editSkillTitle: string;
    activeBadge: string;
    inactiveBadge: string;
    uploadedCount: string;
    searchPlaceholder: string;
    showPanel: string;
    hidePanel: string;
    skillsAppliedLabel: string;
  };
  sortAndFilter: {
    sortLabel: string;
    filterLabel: string;
    dateDesc: string;
    dateAsc: string;
    scheduledAsc: string;
    modifiedDesc: string;
    sizeDesc: string;
    titleAsc: string;
    all: string;
    pinnedOnly: string;
    floatingOnly: string;
    withAttachments: string;
    activeOnly: string;
    inactiveOnly: string;
    noMatches: string;
    resetFilters: string;
  };
  globalSearch: {
    placeholder: string;
    suggestionsLabel: string;
    resultsLabel: string;
    recentLabel: string;
    noResults: string;
    clearLabel: string;
    openSearchLabel: string;
    types: {
      note: string;
      alarm: string;
      reminder: string;
      link: string;
      rss: string;
      voice: string;
      mindmap: string;
      sandbox: string;
    };
  };
}

export const I18N: Record<LangCode, Translations> = {
  es: {
    brand: 'VICO DAILY',
    mainMotto: 'Privacidad soberana y productividad cristalina, 100% offline.',
    airGapOff: 'Aislar Internet',
    airGapOn: 'MODO AISLADO - 0% TRÁFICO EXTERNO',
    airGapTooltip: 'Intercepta y bloquea fetch, XMLHttpRequest y WebSocket salientes',
    installApp: 'Instalar App',
    installIOS: 'Instalar en iOS',
    installModalTitle: 'Instalar VICO DAILY en tu dispositivo',
    installModalDesc: 'Añade VICO DAILY a tu pantalla de inicio para abrirla a pantalla completa y usarla 100% offline.',
    installInstantBtn: 'Instalar al instante',
    installInstantUnavailable: 'El prompt directo requiere HTTPS instalable o que la app no esté ya instalada. Usa la opción de abajo si es necesario.',
    installAlreadyInstalled: 'VICO DAILY ya está instalado en este dispositivo. Usa "Abrir en aplicación" en la barra de direcciones.',
    installOptionalLabel: 'Opcional: Instalar desde el menú del navegador',
    installStep1: '1. En Safari (iPhone/iPad), pulsa el botón Compartir en la barra inferior.',
    installStep2: '2. Desplázate y elige "Añadir a pantalla de inicio".',
    installStep3: '3. En Chrome, Edge o Android, usa el menú del navegador → "Instalar aplicación".',
    close: 'Cerrar',
    save: 'Guardar',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    edit: 'Editar',
    create: 'Crear',
    search: 'Buscar...',
    all: 'Todo',
    today: 'Hoy',
    back: 'Atrás',
    print: 'Imprimir',
    share: 'Compartir',
    readingMode: 'Modo Lectura',
    standardMode: 'Vista Estándar',
    newNewsBtn: 'NEW!',
    newsUpdated: 'Tendencias actualizadas al instante',
    newsBlockedByAirGap: 'Modo Aislado activo: mostrando caché local cifrada',
    viewerReadOnlyBanner: 'Rol Solo Ver activo: puedes inspeccionar todo en vivo, pero la edición está desactivada.',
    sincBtn: 'Sinc',
    sincSyncing: 'Sinc...',
    sincRequiresGoogle: 'Inicia sesión con Google para sincronizar datos entre PC y Móvil.',
    pullToRefreshHint: 'Suelta para actualizar datos desde Google',
    nav: {
      dashboard: 'Inicio',
      notes: 'Notas',
      alarms: 'Alarmas',
      voice: 'Brain',
      links: 'Links & RSS',
      sandbox: 'Sandbox',
      collab: 'Equipo',
      guide: 'Guía',
      settings: 'Ajustes',
    },
    welcome: {
      subtitle: 'Suite Local-First · IndexedDB · Cero Telemetría',
      googleBtn: 'Continuar con Google',
      googleSub: 'Sincronización automática en la nube (PC ↔ Móvil)',
      guestBtn: 'Entrar como Invitado (100% Privado)',
      guestSub: '100% offline en IndexedDB sin internet ni cuenta externa',
      shuffleMotto: 'Otro sublema',
      googleConnecting: 'Conectando con Google…',
      privacyFoot: 'Tus datos se guardan en este dispositivo. Activa "Aislar Internet" en cualquier momento para 0% tráfico externo.',
      privacyPolicyLink: 'Política de Privacidad y Cookies',
      googleErrUnauthorized: 'Dominio "{host}" no autorizado en Firebase Auth. Añade "{host}" en Firebase Console → Authentication → Settings → Authorized domains.',
      googleErrDisabled: 'El proveedor Google está deshabilitado en Firebase Console → Authentication → Sign-in method.',
      googleErrClosed: 'Ventana de Google cerrada antes de completar el acceso.',
      googleErrNetwork: 'Sin conexión para autenticar con Google. El modo Invitado sigue funcionando 100% offline.',
      googleErrGeneric: 'No se pudo completar el acceso con Google ({code}). El modo Invitado sigue 100% offline.',
    },
    dashboard: {
      bannerTitle: 'Centro Diario',
      customizeBanner: 'Cambiar portada',
      uploadBanner: 'Subir imagen',
      privacyIsolated: 'Aislamiento Total Activo',
      privacyLocal: 'Bóveda Local IndexedDB',
      syncGuest: 'Sesión Invitado Offline',
      syncConnected: 'Sync preparado',
      tasksToday: 'Elementos hoy',
      pinnedNotes: 'Notas fijadas',
      activeAlarms: 'Alarmas activas',
      monthView: 'Mensual',
      weekView: 'Semanal',
      moreItems: 'más',
      dayDetailTitle: 'Agenda del día',
      noEventsDay: 'Sin elementos programados para este día.',
      quickAddNote: 'Nota en este día',
      quickAddReminder: 'Recordatorio aquí',
      legendNote: 'Nota fijada',
      legendReminder: 'Recordatorio',
      legendAlarm: 'Alarma',
      legendEvent: 'Evento',
      selectMonthTitle: 'Ir rápido a mes',
      prevYear: 'Año anterior',
      nextYear: 'Año siguiente',
      agendaTab: 'Agenda del día',
      alarmTab: 'Alarma',
      reminderTab: 'Recordatorio',
      quickDateLabel: 'Fecha rápida',
      quickTimeLabel: 'Hora rápida',
      textColorLabel: 'Color de texto',
      noteColorLabel: 'Color de nota',
      soundTypeLabel: 'Tipo de sonido',
      saveNoteBtn: 'Guardar nota',
      saveAlarmBtn: 'Crear alarma',
      saveReminderBtn: 'Crear recordatorio',
      openWheelBtn: 'Selector 3D (2025–2090)',
      hideWheelBtn: 'Ocultar selector 3D',
    },
    notes: {
      title: 'Notas Avanzadas',
      subtitle: 'Estilo Google Keep con adjuntos en IndexedDB y ventanas flotantes persistentes.',
      newNote: 'Nueva Nota',
      hideAllFloating: 'Ocultar flotantes',
      showAllFloating: 'Mostrar flotantes',
      titlePlaceholder: 'Título de la nota...',
      contentPlaceholder: 'Escribe ideas, listas, enlaces o apuntes...',
      tagsPlaceholder: 'Etiquetas separadas por coma (ej. trabajo, urgente)',
      categoryLabel: 'Categoría',
      attachFile: 'Adjuntar archivo / imagen',
      pinLimitReached: 'Límite alcanzado: máximo 10 notas fijadas por categoría.',
      pinnedSection: 'Fijadas',
      otherSection: 'Otras notas',
      floatBtn: 'Flotar',
      floatingActive: 'Flotando',
      enterApp: 'Entrar a la App',
      minimize: 'Minimizar a 2 palabras',
      expand90: 'Estirar al 90%',
      restoreSize: 'Tamaño normal',
      lockNote: 'Bloquear nota',
      unlockNote: 'Desbloquear nota',
      desktopPip: 'Flotar en OS / PiP',
      pipModalTitle: 'Permiso de Ventana Flotante sobre el Sistema',
      pipModalDesc: 'VICO DAILY soporta doble capa: ventana sobre la app y puente nativo de escritorio (Document Picture-in-Picture API) o Android/iOS Overlay.',
      pipLaunchBtn: 'Abrir con Document PiP (Escritorio)',
      androidBridgeTitle: 'Android / iOS Native Bridge (SYSTEM_ALERT_WINDOW)',
      androidBridgeDesc: 'Al empaquetar con Capacitor/TWA, solicita el permiso nativo AndroidOverlayBridge para mostrar notas sobre otras aplicaciones.',
      androidBridgeBtn: 'Solicitar permiso AndroidOverlayBridge',
      emptyState: 'No hay notas que coincidan con tu filtro. Crea tu primera nota local.',
      dateOptional: 'Fecha en calendario (opcional)',
    },
    alarms: {
      title: 'Recordatorios y Alarmas',
      subtitle: 'Rueda táctil 3D estilo iOS, 10 tonos Base64 suaves y pop-up holográfico con soporte de pantalla bloqueada.',
      remindersTab: 'Recordatorios',
      alarmsTab: 'Alarmas',
      newAlarm: 'Nueva Alarma',
      newReminder: 'Nuevo Recordatorio',
      wheelLabel: 'Selector de fecha y hora 3D',
      year: 'Año',
      month: 'Mes',
      day: 'Día',
      hour: 'Hora',
      minute: 'Min',
      toneLabel: 'Tono polifónico Base64',
      previewTone: 'Escuchar',
      stopTone: 'Detener',
      repeatLabel: 'Repetición',
      repeatOnce: 'Una vez',
      repeatDaily: 'Todos los días',
      repeatWeekdays: 'Lunes a viernes',
      repeatWeekly: 'Semanal',
      repeatCustom: 'Personalizada',
      customDaysLabel: 'Días personalizados',
      editAlarm: 'Editar alarma',
      editReminder: 'Editar recordatorio',
      saveChanges: 'Guardar cambios',
      cancelEdit: 'Cancelar edición',
      snoozeLabel: 'Posponer',
      snoozedUntil: 'Pospuesta hasta',
      loadingLabel: 'Cargando alarmas y estado de sincronización…',
      syncRetry: 'Reintentar',
      testPopup3d: 'Probar Pop-Up 3D',
      notifPermission: 'Activar notificaciones del sistema',
      notifGranted: 'Notificaciones activas',
      snooze5: 'Posponer 5 min',
      snooze10: 'Posponer 10 min',
      snooze15: 'Posponer 15 min',
      turnOff: 'Apagar Alarma',
      holoHeaderAlarm: 'ALARMA ACTIVA',
      holoHeaderReminder: 'RECORDATORIO',
      wakeLockActive: 'Wake-Lock activo (pantalla encendida)',
      emptyAlarms: 'Sin alarmas configuradas todavía.',
      emptyReminders: 'Sin recordatorios pendientes.',
      completed: 'Completado',
    },
    voice: {
      title: 'Asistente de Voz Diamante',
      subtitle: 'Walkie-talkie multilingüe (ES / EN / ZH) con motor NLP offline de 150 comandos y respuesta TTS.',
      studioTab: 'Walkie-Talkie',
      commandsTab: 'Comandos de Voz (150)',
      holdToTalk: 'Mantén presionado para hablar',
      listening: 'Escuchando… suelta para procesar',
      releaseToSend: 'Suelta el diamante para crear la tarea',
      floatDiamond: 'Hacer Diamante flotante',
      unfloatDiamond: 'Ocultar Diamante flotante',
      pipDiamond: 'Abrir en PiP',
      dragHint: 'Empuja o desliza el diamante a izquierda o derecha para sentir la física de resorte.',
      textFallbackPlaceholder: 'O prueba un comando por texto: "pon una alarma mañana a las 7:30 revisar correo"',
      processBtn: 'Ejecutar comando',
      recentLogs: 'Historial de comandos recientes',
      noLogs: 'Aún no has dictado comandos. Mantén el diamante o prueba uno del diccionario.',
      commandsIntro: 'Diccionario NLP offline completo: 50 variantes naturales en Español, 50 en Inglés y 50 en Chino Simplificado.',
      tryCommand: 'Probar',
      createdConfirmation: 'Guardado en IndexedDB',
      unknownCommand: 'No reconocí el tipo exacto. Guardado como nota rápida.',
      ttsReplay: 'Repetir voz',
      voiceLangLabel: 'Idioma de reconocimiento de voz',
      intentNote: 'Nota',
      intentReminder: 'Recordatorio',
      intentAlarm: 'Alarma',
    },
    links: {
      title: 'Links y Lector RSS',
      subtitle: 'Captura rápida estilo Pocket (Web Share Target API) y lector RSS offline con Modo Lectura.',
      linksTab: 'Mis Links',
      rssTab: 'Lector RSS',
      addLink: 'Guardar Link',
      simulateShare: 'Simular Share Target',
      urlPlaceholder: 'https://ejemplo.com/articulo',
      titlePlaceholder: 'Título editable...',
      descPlaceholder: 'Breve descripción o apunte personal...',
      tagsPlaceholder: 'Etiquetas (auto-generadas al escribir el título)',
      autoTagHint: 'Etiqueta sugerida automáticamente:',
      pocketTitle: 'Captura rápida VICO Pocket',
      pocketSaved: 'Enlace guardado en IndexedDB',
      addFeed: 'Añadir Feed RSS',
      feedUrlPlaceholder: 'https://sitio.com/rss.xml',
      feedNamePlaceholder: 'Nombre de la fuente',
      refreshFeeds: 'Actualizar feeds',
      openReader: 'Modo Lectura',
      emptyLinks: 'No hay enlaces guardados en esta etiqueta.',
      cachedOffline: 'En caché offline',
    },
    sandbox: {
      title: 'Chat AI & Sandbox en Vivo',
      subtitle: 'Hub multi-chat integrado junto a un entorno HTML/CSS/JS aislado estilo Claude Artifacts.',
      chatHubTitle: 'Hub Multi-Chat AI',
      iframeNotice: 'Algunos proveedores bloquean iframes por cabecera X-Frame-Options. Si ves un marco vacío o bloqueado, ábrelo en ventana acoplada.',
      openDocked: 'Abrir ventana acoplada',
      viewSplit: 'Dividido',
      viewCode: 'Ver Código',
      viewPreview: 'Vista Previa',
      copyCode: 'Copiar Código',
      copied: 'Copiado',
      selectAll: 'Selec. todo',
      pasteCode: 'Pegar',
      saveCheckpoint: 'Guardar Checkpoint',
      checkpointPlaceholder: 'Nombre de la instantánea...',
      shareHtml: 'Compartir HTML',
      saveToLibrary: 'Guardar en Biblio Apps',
      editorTab: 'Editor en Vivo',
      checkpointsTab: 'Checkpoints',
      libraryTab: 'Biblio Apps',
      restore: 'Restaurar',
      runFullscreen: 'Pantalla completa',
      downloadHtml: 'Descargar .html',
      emptyCheckpoints: 'Guarda checkpoints para volver a cualquier versión anterior de tu código.',
      emptyLibrary: 'Tu biblioteca local de apps está vacía. Guarda tu creación desde el editor.',
      templatesLabel: 'Plantilla rápida:',
      openExternal: 'Abrir',
      loadEmbedded: 'Cargar embebido',
      airGapBlocked: 'Los chats AI externos están bloqueados mientras el Modo Aislado está activo. El Sandbox HTML/CSS/JS sigue funcionando 100% offline.',
      pastedOk: 'Código pegado en el sandbox.',
      pasteShortcut: 'Usa Ctrl+V / Cmd+V dentro del editor para pegar.',
    },
    collab: {
      title: 'Colaboración en Tiempo Real',
      subtitle: 'Sesiones compartidas con BroadcastChannel / WebRTC link, pantalla interactiva y control RBAC.',
      sessionLinkLabel: 'Enlace de sesión colaborativa',
      copyLink: 'Copiar enlace',
      newSession: 'Nueva sala',
      inviteEmail: 'Invitar por Email',
      inviteWhatsApp: 'Invitar por WhatsApp',
      screenShareTitle: 'Compartir Pantalla Interactiva',
      startScreenShare: 'Compartir pantalla',
      stopScreenShare: 'Detener captura',
      interactiveBoardTitle: 'Espacio interactivo en vivo',
      addStickyBoard: 'Añadir nota compartida',
      rbacTitle: 'Control de Acceso por Roles (RBAC)',
      activeRoleLabel: 'Tu rol simulado activo:',
      roleViewer: 'Solo Ver',
      roleViewerDesc: 'Lectura en tiempo real sin modificar datos ni ajustes.',
      roleEditor: 'Editor',
      roleEditorDesc: 'Crea y edita Notas, Recordatorios, Alarmas y Calendario.',
      roleAdmin: 'Admin Invitado',
      roleAdminDesc: 'Control total incluyendo parámetros avanzados en Ajustes.',
      addMember: 'Añadir invitado',
      memberNamePlaceholder: 'Nombre del invitado',
      memberEmailPlaceholder: 'correo@empresa.com',
      broadcastHint: 'Abre VICO DAILY en otra pestaña del mismo navegador para ver la sincronización local en tiempo real.',
    },
    guide: {
      title: 'Guía Interactiva de Uso',
      subtitle: 'Recorrido paso a paso traducido dinámicamente a tu idioma activo.',
      prev: 'Anterior',
      next: 'Siguiente',
      stepOf: 'Paso',
      goToFeature: 'Abrir módulo',
    },
    settings: {
      title: 'Ajustes y Privacidad',
      subtitle: 'Idioma, paquetes offline, sonidos hápticos Base64, 4 temas visuales y respaldo JSON.',
      adminOnlyWarning: 'Necesitas el rol Admin Invitado para modificar ajustes. Puedes cambiar tu rol en el módulo Equipo.',
      langTitle: 'Idioma de la Interfaz (i18n)',
      langDesc: 'Cambio instantáneo en toda la aplicación, sublemas, voz Diamante y guía.',
      themesTitle: 'Temas Visuales Exclusivos',
      themesDesc: 'Cuatro atmósferas calibradas con variables CSS semánticas y alto contraste.',
      themeCrystal: 'Glassmorphism Cristalino',
      themeOled: 'Dark OLED Profundo',
      themePink: 'Gamer Pink',
      themeBlue: 'Gamer Blue',
      hapticsTitle: 'Sonidos Hápticos de Interfaz (Base64)',
      hapticsDesc: '5 tonos suaves generados en Base64/WebAudio para clics de botones y navegación.',
      hapticsToggle: 'Activar sonidos hápticos',
      uploadAudio: 'Subir audio local',
      pasteBase64: 'Pegar Base64 personalizado',
      base64NamePlaceholder: 'Nombre del sonido',
      base64DataPlaceholder: 'data:audio/wav;base64,... o cadena Base64',
      addBase64Btn: 'Añadir sonido',
      packsTitle: 'Paquetes de Idioma y Recursos Offline',
      packsDesc: 'Descarga y cachea localmente diccionarios de voz y 3 packs de productividad sin conexión.',
      downloadPack: 'Cachear offline',
      packCached: 'Instalado offline',
      dataTitle: 'Gestión de Datos (IndexedDB)',
      dataDesc: 'Exporta, importa o limpia tu base de datos local con control total.',
      exportJson: 'Exportar copia JSON',
      importMerge: 'Importar (Fusionar)',
      importReplace: 'Importar (Reemplazar)',
      wipeBtn: 'Borrar caché y limpiar datos',
      wipeConfirm1: '¿Seguro que deseas borrar todos los datos locales y la caché del Service Worker?',
      wipeConfirm2: 'Segunda confirmación: esta acción es irreversible si no exportaste tu JSON.',
      wipeFinalBtn: 'Sí, borrar todo definitivamente',
      restoreTitle: 'Puntos de Restauración Pre-Sincronización',
      restoreDesc: 'Se guarda automáticamente una copia local antes de sincronizar con Google (hasta los 5 puntos más recientes).',
      restoreCreateBtn: 'Crear punto ahora',
      restoreEmpty: 'Todavía no hay puntos de restauración. Se crearán automáticamente antes de sincronizar con Google.',
      restoreBtn: 'Restaurar',
      restoreReasonPreSync: 'Antes de Sync Google',
      restoreReasonManual: 'Punto manual',
      restoreSuccess: 'Espacio de trabajo restaurado desde el punto seleccionado.',
      restoreCreated: 'Punto de restauración guardado localmente.',
      accountTitle: 'Cuenta y Pantalla de Bienvenida',
      switchAccount: 'Volver a pantalla de acceso',
      autoSyncMediaTitle: 'Auto-sincronizar archivos multimedia',
      autoSyncMediaDesc: 'Por defecto desactivado: imágenes, PDF y sonidos requieren confirmación manual antes de subirse a la nube.',
      autoSyncMediaToggle: 'Auto-sincronizar multimedia',
    },
    attachments: {
      title: 'Adjuntos',
      attachImage: 'Imagen',
      attachPdf: 'PDF ligero',
      recordVoice: 'Nota de voz',
      stopRecording: 'Detener',
      uploadAudio: 'Subir audio',
      addLink: 'Enlace',
      urlPlaceholder: 'https://ejemplo.com/recurso',
      linkTitlePlaceholder: 'Título opcional del enlace',
      confirmLink: 'Añadir',
      preview: 'Vista previa',
      download: 'Descargar',
      openLink: 'Abrir enlace',
      remove: 'Quitar',
      retrySync: 'Reintentar sync',
      statusLocal: 'Local',
      statusSynced: 'Sincronizado',
      statusPending: 'Pendiente',
      statusError: 'Error',
      loading: 'Procesando adjuntos en IndexedDB…',
      empty: 'Sin adjuntos todavía. Añade una imagen comprimida, PDF ligero, nota de voz o enlace.',
      recording: 'Grabando nota de voz…',
      compressing: 'Comprimiendo imagen…',
      compressedBadge: 'Comprimida',
      errMicUnavailable: 'El micrófono o la grabación de voz no están disponibles en este navegador.',
      errMicDenied: 'Permiso de micrófono denegado. Habilítalo para grabar notas de voz.',
      syncMediaBtn: 'Sincronizar',
      syncMediaConfirmTitle: 'Sincronizar este archivo',
      syncMediaYes: 'Sí',
      syncMediaNo: 'No',
      syncMediaQueued: 'Archivo marcado para sincronizar.',
    },
    agentSkills: {
      title: 'Skills del Agente',
      subtitle: 'Sube archivos .md, .json o .skill (hasta 200). Activa una o varias a la vez y edítalas.',
      uploadBtn: 'Subir skills',
      limitLabel: 'máx. 200',
      limitReached: 'Límite alcanzado: máximo 200 skills.',
      invalidFormat: 'Formato no válido. Solo se aceptan archivos .md, .json y .skill.',
      activeLabel: 'activas',
      enableAll: 'Activar todas',
      disableAll: 'Desactivar todas',
      emptyState: 'Sin skills cargadas. Sube archivos .md, .json o .skill desde tu dispositivo.',
      nameLabel: 'Nombre',
      descLabel: 'Descripción',
      contentLabel: 'Instrucciones / contenido',
      editSkillTitle: 'Editar skill',
      activeBadge: 'Activa',
      inactiveBadge: 'Inactiva',
      uploadedCount: 'skill(s) añadidas.',
      searchPlaceholder: 'Filtrar skills...',
      showPanel: 'Skills',
      hidePanel: 'Ocultar skills',
      skillsAppliedLabel: 'Skills aplicadas',
    },
    sortAndFilter: {
      sortLabel: 'Ordenar',
      filterLabel: 'Filtrar',
      dateDesc: 'Más recientes primero',
      dateAsc: 'Más antiguos primero',
      scheduledAsc: 'Próxima hora',
      modifiedDesc: 'Última modificación',
      sizeDesc: 'Mayor tamaño',
      titleAsc: 'Título (A–Z)',
      all: 'Todos',
      pinnedOnly: 'Fijadas',
      floatingOnly: 'Flotantes',
      withAttachments: 'Con adjuntos',
      activeOnly: 'Activos',
      inactiveOnly: 'Completados / Pausados',
      noMatches: 'Sin resultados para este filtro o búsqueda.',
      resetFilters: 'Limpiar filtros',
    },
    globalSearch: {
      placeholder: 'Buscar notas, alarmas, recordatorios...',
      suggestionsLabel: 'Sugerencias',
      resultsLabel: 'Resultados',
      recentLabel: 'Recientes',
      noResults: 'Sin coincidencias para tu búsqueda.',
      clearLabel: 'Limpiar búsqueda',
      openSearchLabel: 'Abrir buscador global',
      types: {
        note: 'Nota',
        alarm: 'Alarma',
        reminder: 'Recordatorio',
        link: 'Enlace',
        rss: 'RSS',
        voice: 'Voz',
        mindmap: 'Mapa',
        sandbox: 'App',
      },
    },
  },
  en: {
    brand: 'VICO DAILY',
    mainMotto: 'Sovereign privacy and crystalline productivity, 100% offline.',
    airGapOff: 'Isolate Internet',
    airGapOn: 'ISOLATED MODE - 0% EXTERNAL TRAFFIC',
    airGapTooltip: 'Intercepts and blocks outgoing fetch, XMLHttpRequest, and WebSocket calls',
    installApp: 'Install App',
    installIOS: 'Install on iOS',
    installModalTitle: 'Install VICO DAILY on your device',
    installModalDesc: 'Add VICO DAILY to your home screen for full-screen standalone launch and 100% offline speed.',
    installInstantBtn: 'Install Instantly',
    installInstantUnavailable: 'Direct browser prompt is unavailable in this view. Use the optional menu steps below.',
    installAlreadyInstalled: 'VICO DAILY is already installed in this browser. Click "Open in app" in the address bar.',
    installOptionalLabel: 'Optional: Install via browser menu',
    installStep1: '1. On iPhone/iPad Safari, tap the Share button in the toolbar.',
    installStep2: '2. Scroll down and select "Add to Home Screen".',
    installStep3: '3. On Chrome, Edge, or Android, open the browser menu → "Install app".',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    create: 'Create',
    search: 'Search...',
    all: 'All',
    today: 'Today',
    back: 'Back',
    print: 'Print',
    share: 'Share',
    readingMode: 'Reader Mode',
    standardMode: 'Standard View',
    newNewsBtn: 'NEW!',
    newsUpdated: 'Trends refreshed immediately',
    newsBlockedByAirGap: 'Air-Gap active: serving local offline cache',
    viewerReadOnlyBanner: 'Viewer role active: live read-only access, editing is disabled.',
    sincBtn: 'Sinc',
    sincSyncing: 'Sync...',
    sincRequiresGoogle: 'Sign in with Google to sync notes, calendars, and alarms across PC & Mobile.',
    pullToRefreshHint: 'Release to sync latest updates from Google',
    nav: {
      dashboard: 'Home',
      notes: 'Notes',
      alarms: 'Alarms',
      voice: 'Brain',
      links: 'Links & RSS',
      sandbox: 'Sandbox',
      collab: 'Team',
      guide: 'Guide',
      settings: 'Settings',
    },
    welcome: {
      subtitle: 'Local-First Suite · IndexedDB · Zero Telemetry',
      googleBtn: 'Continue with Google',
      googleSub: 'Automatic cloud sync across PC & Mobile',
      guestBtn: 'Enter as Guest (100% Private)',
      guestSub: '100% offline IndexedDB vault with no internet required',
      shuffleMotto: 'Next motto',
      googleConnecting: 'Connecting to Google…',
      privacyFoot: 'Your data lives on this device. Enable "Isolate Internet" anytime for 0% external traffic.',
      privacyPolicyLink: 'Privacy & Cookies Policy',
      googleErrUnauthorized: 'Domain "{host}" is not authorized in Firebase Auth. Add "{host}" in Firebase Console → Authentication → Settings → Authorized domains.',
      googleErrDisabled: 'Google Sign-In is disabled in Firebase Console → Authentication → Sign-in method.',
      googleErrClosed: 'Google sign-in popup was closed before completing login.',
      googleErrNetwork: 'Network unavailable for Google sign-in. Guest mode works 100% offline.',
      googleErrGeneric: 'Could not complete Google sign-in ({code}). Guest mode works 100% offline.',
    },
    dashboard: {
      bannerTitle: 'Daily Hub',
      customizeBanner: 'Switch cover',
      uploadBanner: 'Upload image',
      privacyIsolated: 'Full Air-Gap Active',
      privacyLocal: 'Local IndexedDB Vault',
      syncGuest: 'Offline Guest Session',
      syncConnected: 'Sync ready',
      tasksToday: 'Items today',
      pinnedNotes: 'Pinned notes',
      activeAlarms: 'Active alarms',
      monthView: 'Month',
      weekView: 'Week',
      moreItems: 'more',
      dayDetailTitle: 'Day schedule',
      noEventsDay: 'No scheduled items for this day.',
      quickAddNote: 'Note on this day',
      quickAddReminder: 'Reminder here',
      legendNote: 'Pinned note',
      legendReminder: 'Reminder',
      legendAlarm: 'Alarm',
      legendEvent: 'Event',
      selectMonthTitle: 'Jump to month',
      prevYear: 'Previous year',
      nextYear: 'Next year',
      agendaTab: 'Day schedule',
      alarmTab: 'Alarm',
      reminderTab: 'Reminder',
      quickDateLabel: 'Quick date',
      quickTimeLabel: 'Quick time',
      textColorLabel: 'Text color',
      noteColorLabel: 'Note color',
      soundTypeLabel: 'Sound type',
      saveNoteBtn: 'Save note',
      saveAlarmBtn: 'Create alarm',
      saveReminderBtn: 'Create reminder',
      openWheelBtn: '3D Picker (2025–2090)',
      hideWheelBtn: 'Hide 3D picker',
    },
    notes: {
      title: 'Advanced Notes',
      subtitle: 'Google Keep-style notes with IndexedDB attachments and persistent floating windows.',
      newNote: 'New Note',
      hideAllFloating: 'Hide floating',
      showAllFloating: 'Show floating',
      titlePlaceholder: 'Note title...',
      contentPlaceholder: 'Write ideas, checklists, links, or notes...',
      tagsPlaceholder: 'Comma-separated tags (e.g. work, urgent)',
      categoryLabel: 'Category',
      attachFile: 'Attach file / image',
      pinLimitReached: 'Limit reached: maximum 10 pinned notes per category.',
      pinnedSection: 'Pinned',
      otherSection: 'Other notes',
      floatBtn: 'Float',
      floatingActive: 'Floating',
      enterApp: 'Open in App',
      minimize: 'Minimize to 2 words',
      expand90: 'Stretch to 90%',
      restoreSize: 'Normal size',
      lockNote: 'Lock note',
      unlockNote: 'Unlock note',
      desktopPip: 'OS Float / PiP',
      pipModalTitle: 'System Floating Window Permission',
      pipModalDesc: 'VICO DAILY supports dual layers: in-app sticky window plus desktop Document Picture-in-Picture API and Android/iOS Overlay bridge.',
      pipLaunchBtn: 'Launch Document PiP (Desktop)',
      androidBridgeTitle: 'Android / iOS Native Bridge (SYSTEM_ALERT_WINDOW)',
      androidBridgeDesc: 'When packaged with Capacitor/TWA, requests the native AndroidOverlayBridge permission to float above other apps.',
      androidBridgeBtn: 'Request AndroidOverlayBridge permission',
      emptyState: 'No notes match your filter. Create your first local note.',
      dateOptional: 'Calendar date (optional)',
    },
    alarms: {
      title: 'Reminders & Alarms',
      subtitle: 'iOS-style 3D wheel picker, 10 gentle Base64 tones, and holographic lock-screen pop-up.',
      remindersTab: 'Reminders',
      alarmsTab: 'Alarms',
      newAlarm: 'New Alarm',
      newReminder: 'New Reminder',
      wheelLabel: '3D date & time picker',
      year: 'Year',
      month: 'Month',
      day: 'Day',
      hour: 'Hour',
      minute: 'Min',
      toneLabel: 'Polyphonic Base64 tone',
      previewTone: 'Preview',
      stopTone: 'Stop',
      repeatLabel: 'Repeat',
      repeatOnce: 'Once',
      repeatDaily: 'Every day',
      repeatWeekdays: 'Weekdays',
      repeatWeekly: 'Weekly',
      repeatCustom: 'Custom',
      customDaysLabel: 'Custom days',
      editAlarm: 'Edit alarm',
      editReminder: 'Edit reminder',
      saveChanges: 'Save changes',
      cancelEdit: 'Cancel edit',
      snoozeLabel: 'Snooze',
      snoozedUntil: 'Snoozed until',
      loadingLabel: 'Loading alarms and sync state…',
      syncRetry: 'Retry',
      testPopup3d: 'Test 3D Pop-Up',
      notifPermission: 'Enable system notifications',
      notifGranted: 'Notifications active',
      snooze5: 'Snooze 5 min',
      snooze10: 'Snooze 10 min',
      snooze15: 'Snooze 15 min',
      turnOff: 'Turn Off Alarm',
      holoHeaderAlarm: 'ACTIVE ALARM',
      holoHeaderReminder: 'REMINDER',
      wakeLockActive: 'Wake-Lock active (screen kept awake)',
      emptyAlarms: 'No alarms configured yet.',
      emptyReminders: 'No pending reminders.',
      completed: 'Completed',
    },
    voice: {
      title: 'Diamond Voice Assistant',
      subtitle: 'Multilingual walkie-talkie (ES / EN / ZH) with 150-command offline NLP engine and TTS playback.',
      studioTab: 'Walkie-Talkie',
      commandsTab: 'Voice Commands (150)',
      holdToTalk: 'Hold to speak',
      listening: 'Listening… release to process',
      releaseToSend: 'Release the diamond to create the task',
      floatDiamond: 'Float Diamond',
      unfloatDiamond: 'Hide floating Diamond',
      pipDiamond: 'Open in PiP',
      dragHint: 'Push or slide the diamond left or right for tactile spring rotation.',
      textFallbackPlaceholder: 'Or test a text command: "set an alarm tomorrow at 7:30 review email"',
      processBtn: 'Run command',
      recentLogs: 'Recent voice history',
      noLogs: 'No voice commands yet. Hold the diamond or try one from the dictionary.',
      commandsIntro: 'Full offline NLP dictionary: 50 natural patterns in Spanish, 50 in English, and 50 in Simplified Chinese.',
      tryCommand: 'Try',
      createdConfirmation: 'Saved to IndexedDB',
      unknownCommand: 'Could not detect exact intent. Saved as a quick note.',
      ttsReplay: 'Replay voice',
      voiceLangLabel: 'Voice recognition language',
      intentNote: 'Note',
      intentReminder: 'Reminder',
      intentAlarm: 'Alarm',
    },
    links: {
      title: 'Links & RSS Reader',
      subtitle: 'Pocket-style instant capture (Web Share Target API) and offline RSS reader with Reader Mode.',
      linksTab: 'My Links',
      rssTab: 'RSS Reader',
      addLink: 'Save Link',
      simulateShare: 'Simulate Share Target',
      urlPlaceholder: 'https://example.com/article',
      titlePlaceholder: 'Editable title...',
      descPlaceholder: 'Brief description or personal note...',
      tagsPlaceholder: 'Tags (auto-suggested from title keywords)',
      autoTagHint: 'Auto-suggested tag:',
      pocketTitle: 'VICO Pocket Quick Capture',
      pocketSaved: 'Link saved to IndexedDB',
      addFeed: 'Add RSS Feed',
      feedUrlPlaceholder: 'https://site.com/rss.xml',
      feedNamePlaceholder: 'Feed title',
      refreshFeeds: 'Refresh feeds',
      openReader: 'Reader Mode',
      emptyLinks: 'No saved links for this tag.',
      cachedOffline: 'Cached offline',
    },
    sandbox: {
      title: 'AI Chat & Live Sandbox',
      subtitle: 'Embedded multi-chat hub paired with an isolated Claude Artifacts-style HTML/CSS/JS sandbox.',
      chatHubTitle: 'Multi-Chat AI Hub',
      iframeNotice: 'Some providers block iframe embeds via X-Frame-Options. If blank or blocked, launch it in a docked window.',
      openDocked: 'Open docked window',
      viewSplit: 'Split',
      viewCode: 'Edit Code',
      viewPreview: 'Preview',
      copyCode: 'Copy Code',
      copied: 'Copied',
      selectAll: 'Select all',
      pasteCode: 'Paste',
      saveCheckpoint: 'Save Checkpoint',
      checkpointPlaceholder: 'Snapshot title...',
      shareHtml: 'Share HTML',
      saveToLibrary: 'Save to App Library',
      editorTab: 'Live Editor',
      checkpointsTab: 'Checkpoints',
      libraryTab: 'App Library',
      restore: 'Restore',
      runFullscreen: 'Fullscreen',
      downloadHtml: 'Download .html',
      emptyCheckpoints: 'Save checkpoints to restore any earlier version of your code.',
      emptyLibrary: 'Your local app library is empty. Save a build from the editor.',
      templatesLabel: 'Quick template:',
      openExternal: 'Open',
      loadEmbedded: 'Load embedded',
      airGapBlocked: 'External AI chats are blocked while Air-Gap mode is active. The HTML/CSS/JS Sandbox continues working 100% offline.',
      pastedOk: 'Code pasted into sandbox.',
      pasteShortcut: 'Use Ctrl+V / Cmd+V inside the editor to paste.',
    },
    collab: {
      title: 'Real-Time Collaboration',
      subtitle: 'Shared sessions via BroadcastChannel / WebRTC link, interactive screen share, and RBAC roles.',
      sessionLinkLabel: 'Collaborative session link',
      copyLink: 'Copy link',
      newSession: 'New room',
      inviteEmail: 'Invite via Email',
      inviteWhatsApp: 'Invite via WhatsApp',
      screenShareTitle: 'Interactive Screen Share',
      startScreenShare: 'Share screen',
      stopScreenShare: 'Stop capture',
      interactiveBoardTitle: 'Live shared workspace',
      addStickyBoard: 'Add shared note',
      rbacTitle: 'Role-Based Access Control (RBAC)',
      activeRoleLabel: 'Active simulated role:',
      roleViewer: 'Viewer',
      roleViewerDesc: 'Real-time read-only access without modifying data.',
      roleEditor: 'Editor',
      roleEditorDesc: 'Create and edit Notes, Reminders, Alarms, and Calendar.',
      roleAdmin: 'Guest Admin',
      roleAdminDesc: 'Full access including advanced Settings parameters.',
      addMember: 'Add guest',
      memberNamePlaceholder: 'Guest name',
      memberEmailPlaceholder: 'email@company.com',
      broadcastHint: 'Open VICO DAILY in a second tab in this browser to see live cross-tab sync.',
    },
    guide: {
      title: 'Interactive User Guide',
      subtitle: 'Step-by-step walkthrough dynamically translated to your active language.',
      prev: 'Previous',
      next: 'Next',
      stepOf: 'Step',
      goToFeature: 'Open module',
    },
    settings: {
      title: 'Settings & Privacy',
      subtitle: 'Language, offline packs, Base64 haptic sounds, 4 visual themes, and JSON backup.',
      adminOnlyWarning: 'Guest Admin role is required to modify settings. Switch your role in the Team module.',
      langTitle: 'Interface Language (i18n)',
      langDesc: 'Instant switching across the app, sublemas, Diamond voice engine, and guide.',
      themesTitle: 'Exclusive Visual Themes',
      themesDesc: 'Four calibrated atmospheres powered by semantic CSS variables.',
      themeCrystal: 'Crystalline Glassmorphism',
      themeOled: 'Deep Dark OLED',
      themePink: 'Gamer Pink',
      themeBlue: 'Gamer Blue',
      hapticsTitle: 'Interface Haptic Sounds (Base64)',
      hapticsDesc: '5 gentle Base64/WebAudio tones for button clicks and navigation.',
      hapticsToggle: 'Enable haptic sounds',
      uploadAudio: 'Upload local audio',
      pasteBase64: 'Paste custom Base64',
      base64NamePlaceholder: 'Sound name',
      base64DataPlaceholder: 'data:audio/wav;base64,... or raw Base64',
      addBase64Btn: 'Add sound',
      packsTitle: 'Offline Language & Resource Packs',
      packsDesc: 'Download and cache voice dictionaries plus 3 offline productivity packs locally.',
      downloadPack: 'Cache offline',
      packCached: 'Cached offline',
      dataTitle: 'Data Management (IndexedDB)',
      dataDesc: 'Export, import, or wipe your local database with complete control.',
      exportJson: 'Export JSON backup',
      importMerge: 'Import (Merge)',
      importReplace: 'Import (Replace)',
      wipeBtn: 'Clear cache & wipe data',
      wipeConfirm1: 'Are you sure you want to delete all local data and Service Worker caches?',
      wipeConfirm2: 'Final confirmation: this cannot be undone unless you exported a JSON backup.',
      wipeFinalBtn: 'Yes, wipe everything permanently',
      restoreTitle: 'Pre-Sync Restore Points',
      restoreDesc: 'Automatically saves a local snapshot right before syncing with Google (up to the 5 most recent points).',
      restoreCreateBtn: 'Create point now',
      restoreEmpty: 'No restore points yet. One will be created automatically before syncing with Google.',
      restoreBtn: 'Restore',
      restoreReasonPreSync: 'Pre-Google Sync',
      restoreReasonManual: 'Manual checkpoint',
      restoreSuccess: 'Workspace restored from selected checkpoint.',
      restoreCreated: 'Restore point saved locally.',
      accountTitle: 'Account & Welcome Screen',
      switchAccount: 'Return to sign-in screen',
      autoSyncMediaTitle: 'Auto-sync media files',
      autoSyncMediaDesc: 'Off by default: images, PDFs, and audio files require manual confirmation before uploading to the cloud.',
      autoSyncMediaToggle: 'Auto-sync media',
    },
    attachments: {
      title: 'Attachments',
      attachImage: 'Image',
      attachPdf: 'Light PDF',
      recordVoice: 'Voice note',
      stopRecording: 'Stop',
      uploadAudio: 'Upload audio',
      addLink: 'Link',
      urlPlaceholder: 'https://example.com/resource',
      linkTitlePlaceholder: 'Optional link title',
      confirmLink: 'Add',
      preview: 'Preview',
      download: 'Download',
      openLink: 'Open link',
      remove: 'Remove',
      retrySync: 'Retry sync',
      statusLocal: 'Local',
      statusSynced: 'Synced',
      statusPending: 'Pending',
      statusError: 'Error',
      loading: 'Processing attachments in IndexedDB…',
      empty: 'No attachments yet. Add a compressed image, light PDF, voice note, or link.',
      recording: 'Recording voice note…',
      compressing: 'Compressing image…',
      compressedBadge: 'Compressed',
      errMicUnavailable: 'Microphone recording is unavailable in this browser.',
      errMicDenied: 'Microphone permission denied. Enable it to record voice notes.',
      syncMediaBtn: 'Sync',
      syncMediaConfirmTitle: 'Sync this file',
      syncMediaYes: 'Yes',
      syncMediaNo: 'No',
      syncMediaQueued: 'File queued for sync.',
    },
    agentSkills: {
      title: 'Agent Skills',
      subtitle: 'Upload .md, .json, or .skill files (up to 200). Enable one or multiple at once and edit them.',
      uploadBtn: 'Upload skills',
      limitLabel: 'max 200',
      limitReached: 'Limit reached: maximum 200 skills.',
      invalidFormat: 'Unsupported format. Only .md, .json, and .skill files are allowed.',
      activeLabel: 'active',
      enableAll: 'Enable all',
      disableAll: 'Disable all',
      emptyState: 'No skills uploaded yet. Upload .md, .json, or .skill files from your device.',
      nameLabel: 'Name',
      descLabel: 'Description',
      contentLabel: 'Instructions / content',
      editSkillTitle: 'Edit skill',
      activeBadge: 'Active',
      inactiveBadge: 'Inactive',
      uploadedCount: 'skill(s) added.',
      searchPlaceholder: 'Filter skills...',
      showPanel: 'Skills',
      hidePanel: 'Hide skills',
      skillsAppliedLabel: 'Skills applied',
    },
    sortAndFilter: {
      sortLabel: 'Sort',
      filterLabel: 'Filter',
      dateDesc: 'Newest first',
      dateAsc: 'Oldest first',
      scheduledAsc: 'Upcoming time',
      modifiedDesc: 'Last modified',
      sizeDesc: 'Largest size',
      titleAsc: 'Title (A–Z)',
      all: 'All',
      pinnedOnly: 'Pinned',
      floatingOnly: 'Floating',
      withAttachments: 'With attachments',
      activeOnly: 'Active',
      inactiveOnly: 'Completed / Paused',
      noMatches: 'No items match this filter or search.',
      resetFilters: 'Reset filters',
    },
    globalSearch: {
      placeholder: 'Search notes, alarms, reminders...',
      suggestionsLabel: 'Suggestions',
      resultsLabel: 'Results',
      recentLabel: 'Recent',
      noResults: 'No matching items found.',
      clearLabel: 'Clear search',
      openSearchLabel: 'Open global search',
      types: {
        note: 'Note',
        alarm: 'Alarm',
        reminder: 'Reminder',
        link: 'Link',
        rss: 'RSS',
        voice: 'Voice',
        mindmap: 'Mind Map',
        sandbox: 'App',
      },
    },
  },
  zh: {
    brand: 'VICO DAILY',
    mainMotto: '自主隐私与晶莹生产力，100% 离线运行。',
    airGapOff: '隔离网络',
    airGapOn: '隔离模式 - 0% 外部流量',
    airGapTooltip: '拦截并阻止所有向外的 fetch、XMLHttpRequest 与 WebSocket 请求',
    installApp: '安装应用',
    installIOS: 'iOS 安装',
    installModalTitle: '将 VICO DAILY 安装到设备',
    installModalDesc: '添加到主屏幕，享受全屏原生启动与 100% 离线高速体验。',
    installInstantBtn: '立即一键安装',
    installInstantUnavailable: '当前视图无法唤起浏览器直接安装弹窗，可使用下方可选菜单步骤。',
    installAlreadyInstalled: 'VICO DAILY 已安装在此浏览器中，请点击地址栏中的“在应用中打开”。',
    installOptionalLabel: '可选：通过浏览器菜单安装',
    installStep1: '1. 在 iPhone/iPad Safari 中点击底部“分享”按钮。',
    installStep2: '2. 向下滑动并选择“添加到主屏幕”。',
    installStep3: '3. 在 Chrome、Edge 或安卓浏览器菜单中选择“安装应用”。',
    close: '关闭',
    save: '保存',
    cancel: '取消',
    delete: '删除',
    edit: '编辑',
    create: '创建',
    search: '搜索...',
    all: '全部',
    today: '今天',
    back: '返回',
    print: '打印',
    share: '分享',
    readingMode: '阅读模式',
    standardMode: '标准视图',
    newNewsBtn: 'NEW!',
    newsUpdated: '趋势资讯已即时刷新',
    newsBlockedByAirGap: '隔离模式已开启：正在显示本地离线缓存',
    viewerReadOnlyBanner: '当前为只读访客角色：可实时浏览，编辑功能已禁用。',
    sincBtn: 'Sinc',
    sincSyncing: '同步中',
    sincRequiresGoogle: '使用 Google 登录后即可在电脑与手机之间自动同步数据。',
    pullToRefreshHint: '松开立即从 Google 同步最新数据',
    nav: {
      dashboard: '首页',
      notes: '笔记',
      alarms: '闹钟',
      voice: 'Brain',
      links: '链接 RSS',
      sandbox: '沙盒',
      collab: '协作',
      guide: '指南',
      settings: '设置',
    },
    welcome: {
      subtitle: '本地优先套件 · IndexedDB · 零遥测',
      googleBtn: '使用 Google 继续',
      googleSub: '支持电脑与手机之间自动云同步',
      guestBtn: '访客进入（100% 私密离线）',
      guestSub: '100% 离线 IndexedDB 存储，无需联网或外部账号',
      shuffleMotto: '换一句箴言',
      googleConnecting: '正在连接 Google…',
      privacyFoot: '你的数据完全保存在本设备中。随时开启“隔离网络”实现 0% 外部流量。',
      privacyPolicyLink: '隐私与 Cookie 政策',
      googleErrUnauthorized: '域名“{host}”未在 Firebase Auth 授权。请在 Firebase 控制台 → Authentication → Settings → Authorized domains 添加该域名。',
      googleErrDisabled: 'Google 登录提供商未启用，请在 Firebase 控制台 → Authentication → Sign-in method 中开启。',
      googleErrClosed: '已取消 Google 登录窗口。',
      googleErrNetwork: '无法连接 Google 登录，请检查网络。本地访客模式依然 100% 离线可用。',
      googleErrGeneric: 'Google 登录未完成（{code}）。本地访客模式依然 100% 离线可用。',
    },
    dashboard: {
      bannerTitle: '每日中心',
      customizeBanner: '更换封面',
      uploadBanner: '上传图片',
      privacyIsolated: '完全隔离已激活',
      privacyLocal: '本地 IndexedDB 金库',
      syncGuest: '离线访客会话',
      syncConnected: '同步接口就绪',
      tasksToday: '今日事项',
      pinnedNotes: '置顶笔记',
      activeAlarms: '启用闹钟',
      monthView: '月视图',
      weekView: '周视图',
      moreItems: '项更多',
      dayDetailTitle: '当日日程',
      noEventsDay: '这一天暂无安排。',
      quickAddNote: '添加当日笔记',
      quickAddReminder: '添加当日提醒',
      legendNote: '置顶笔记',
      legendReminder: '提醒',
      legendAlarm: '闹钟',
      legendEvent: '事件',
      selectMonthTitle: '快速跳转月份',
      prevYear: '上一年',
      nextYear: '下一年',
      agendaTab: '当日日程',
      alarmTab: '闹钟',
      reminderTab: '提醒',
      quickDateLabel: '快捷日期',
      quickTimeLabel: '快捷时间',
      textColorLabel: '文字颜色',
      noteColorLabel: '笔记颜色',
      soundTypeLabel: '提示音类型',
      saveNoteBtn: '保存笔记',
      saveAlarmBtn: '创建闹钟',
      saveReminderBtn: '创建提醒',
      openWheelBtn: '3D 选择器 (2025–2090)',
      hideWheelBtn: '收起 3D 选择器',
    },
    notes: {
      title: '高级笔记',
      subtitle: '类 Google Keep 体验，支持 IndexedDB 附件与持久化悬浮便签。',
      newNote: '新建笔记',
      hideAllFloating: '隐藏悬浮窗',
      showAllFloating: '显示悬浮窗',
      titlePlaceholder: '笔记标题...',
      contentPlaceholder: '写下灵感、清单、链接或备忘...',
      tagsPlaceholder: '用逗号分隔标签（如：工作, 紧急）',
      categoryLabel: '分类',
      attachFile: '添加附件 / 图片',
      pinLimitReached: '已达上限：每个分类最多置顶 10 条笔记。',
      pinnedSection: '已置顶',
      otherSection: '其他笔记',
      floatBtn: '悬浮',
      floatingActive: '悬浮中',
      enterApp: '回到应用',
      minimize: '折叠为两词胶囊',
      expand90: '放大至 90%',
      restoreSize: '恢复尺寸',
      lockNote: '锁定便签',
      unlockNote: '解锁便签',
      desktopPip: '系统悬浮 / PiP',
      pipModalTitle: '系统级悬浮窗权限',
      pipModalDesc: 'VICO DAILY 支持双层悬浮：应用内拖拽便签，以及桌面 Document Picture-in-Picture API 与 Android/iOS 原生桥接。',
      pipLaunchBtn: '启动桌面 Document PiP',
      androidBridgeTitle: 'Android / iOS 原生桥接 (SYSTEM_ALERT_WINDOW)',
      androidBridgeDesc: '通过 Capacitor/TWA 打包时，调用 AndroidOverlayBridge 请求跨应用悬浮权限。',
      androidBridgeBtn: '请求 AndroidOverlayBridge 权限',
      emptyState: '没有符合筛选条件的笔记，立即创建第一条本地笔记。',
      dateOptional: '关联日历日期（可选）',
    },
    alarms: {
      title: '提醒与闹钟',
      subtitle: 'iOS 风格 3D 滚轮时间选择器、10 首柔和 Base64 铃声与立体全息锁屏弹窗。',
      remindersTab: '提醒',
      alarmsTab: '闹钟',
      newAlarm: '新建闹钟',
      newReminder: '新建提醒',
      wheelLabel: '3D 日期时间滚轮',
      year: '年',
      month: '月',
      day: '日',
      hour: '时',
      minute: '分',
      toneLabel: '复音 Base64 铃声',
      previewTone: '试听',
      stopTone: '停止',
      repeatLabel: '重复频率',
      repeatOnce: '仅一次',
      repeatDaily: '每天',
      repeatWeekdays: '工作日',
      repeatWeekly: '每周',
      repeatCustom: '自定义',
      customDaysLabel: '自定义星期',
      editAlarm: '编辑闹钟',
      editReminder: '编辑提醒',
      saveChanges: '保存更改',
      cancelEdit: '取消编辑',
      snoozeLabel: '稍后提醒',
      snoozedUntil: '已延后至',
      loadingLabel: '正在加载闹钟与同步状态…',
      syncRetry: '重试',
      testPopup3d: '测试 3D 弹窗',
      notifPermission: '开启系统通知',
      notifGranted: '系统通知已开启',
      snooze5: '稍后 5 分钟',
      snooze10: '稍后 10 分钟',
      snooze15: '稍后 15 分钟',
      turnOff: '关闭闹钟',
      holoHeaderAlarm: '闹钟响铃中',
      holoHeaderReminder: '重要提醒',
      wakeLockActive: 'Wake-Lock 屏幕常亮已激活',
      emptyAlarms: '暂未设置任何闹钟。',
      emptyReminders: '暂无待办提醒。',
      completed: '已完成',
    },
    voice: {
      title: '钻石语音助手',
      subtitle: '微信式按住说话三语对讲机（中/英/西），内置 150 条离线 NLP 指令与 TTS 语音播报。',
      studioTab: '对讲机',
      commandsTab: '语音指令库 (150)',
      holdToTalk: '按住说话',
      listening: '正在聆听…松开立即执行',
      releaseToSend: '松开钻石即可创建任务',
      floatDiamond: '悬浮钻石按钮',
      unfloatDiamond: '隐藏悬浮钻石',
      pipDiamond: '桌面 PiP 打开',
      dragHint: '向左右轻推或滑动钻石，感受弹簧物理微旋。',
      textFallbackPlaceholder: '或直接输入测试指令：“设置闹钟 明天早上7点半 检查邮件”',
      processBtn: '执行指令',
      recentLogs: '最近语音记录',
      noLogs: '暂无语音记录。按住钻石说话，或在指令库点击试一试。',
      commandsIntro: '完整离线 NLP 指令词典：西班牙语 50 条、英语 50 条、简体中文 50 条。',
      tryCommand: '试用',
      createdConfirmation: '已保存至 IndexedDB',
      unknownCommand: '未匹配明确类型，已保存为快速笔记。',
      ttsReplay: '重播语音',
      voiceLangLabel: '语音识别语言',
      intentNote: '笔记',
      intentReminder: '提醒',
      intentAlarm: '闹钟',
    },
    links: {
      title: '链接收藏与 RSS 阅读器',
      subtitle: '类 Pocket 快捷捕获（Web Share Target API）与支持离线缓存的 RSS 阅读模式。',
      linksTab: '我的链接',
      rssTab: 'RSS 阅读器',
      addLink: '保存链接',
      simulateShare: '模拟 Share Target',
      urlPlaceholder: 'https://example.com/article',
      titlePlaceholder: '可编辑标题...',
      descPlaceholder: '简短描述或个人批注...',
      tagsPlaceholder: '标签（根据标题关键词自动生成）',
      autoTagHint: '智能推荐标签：',
      pocketTitle: 'VICO Pocket 快捷收藏',
      pocketSaved: '链接已保存至 IndexedDB',
      addFeed: '添加 RSS 源',
      feedUrlPlaceholder: 'https://site.com/rss.xml',
      feedNamePlaceholder: '订阅源名称',
      refreshFeeds: '刷新订阅',
      openReader: '阅读模式',
      emptyLinks: '该标签下暂无收藏链接。',
      cachedOffline: '已离线缓存',
    },
    sandbox: {
      title: 'AI 对话中心与实时沙盒',
      subtitle: '集成多模型对话标签与类 Claude Artifacts 隔离 HTML/CSS/JS 实时预览沙盒。',
      chatHubTitle: '多 AI 对话中心',
      iframeNotice: '部分平台因 X-Frame-Options 限制 iframe 嵌入。如遇空白或拦截，请点击下方停靠窗口打开。',
      openDocked: '停靠窗口打开',
      viewSplit: '分屏',
      viewCode: '查看代码',
      viewPreview: '实时预览',
      copyCode: '复制代码',
      copied: '已复制',
      selectAll: '全选',
      pasteCode: '粘贴',
      saveCheckpoint: '保存检查点',
      checkpointPlaceholder: '输入快照标题...',
      shareHtml: '分享 HTML',
      saveToLibrary: '存入应用库',
      editorTab: '实时编辑',
      checkpointsTab: '检查点',
      libraryTab: '应用库',
      restore: '恢复',
      runFullscreen: '全屏运行',
      downloadHtml: '下载 .html',
      emptyCheckpoints: '保存检查点即可随时回退到任意历史版本。',
      emptyLibrary: '本地应用库为空，可在编辑器中一键保存作品。',
      templatesLabel: '快速模板：',
      openExternal: '打开',
      loadEmbedded: '嵌入加载',
      airGapBlocked: '隔离模式下已屏蔽外部 AI 聊天，右侧 HTML/CSS/JS 沙盒依然 100% 离线可用。',
      pastedOk: '代码已粘贴至沙盒。',
      pasteShortcut: '请在编辑器内使用 Ctrl+V / Cmd+V 粘贴。',
    },
    collab: {
      title: '实时协作与权限控制',
      subtitle: '基于 BroadcastChannel / WebRTC 链接的共享会话、交互式投屏与 RBAC 角色管理。',
      sessionLinkLabel: '协作会话链接',
      copyLink: '复制链接',
      newSession: '新建房间',
      inviteEmail: '邮件邀请',
      inviteWhatsApp: 'WhatsApp 邀请',
      screenShareTitle: '交互式屏幕共享',
      startScreenShare: '共享屏幕',
      stopScreenShare: '停止共享',
      interactiveBoardTitle: '实时共享白板',
      addStickyBoard: '添加共享便签',
      rbacTitle: '基于角色的访问控制 (RBAC)',
      activeRoleLabel: '当前模拟角色：',
      roleViewer: '仅查看',
      roleViewerDesc: '实时只读浏览，不可修改任何数据。',
      roleEditor: '编辑者',
      roleEditorDesc: '可查看、创建和编辑笔记、提醒、闹钟与日历。',
      roleAdmin: '访客管理员',
      roleAdminDesc: '拥有全部控制权，包括修改系统设置。',
      addMember: '添加成员',
      memberNamePlaceholder: '访客姓名',
      memberEmailPlaceholder: 'email@company.com',
      broadcastHint: '在同一浏览器打开第二个 VICO DAILY 标签页，即可体验实时同步。',
    },
    guide: {
      title: '交互式使用指南',
      subtitle: '随当前语言动态切换的分步功能导览卡片。',
      prev: '上一步',
      next: '下一步',
      stepOf: '步骤',
      goToFeature: '打开模块',
    },
    settings: {
      title: '设置与隐私',
      subtitle: '语言切换、离线资源包、Base64 触感音效、4 套视觉主题与 JSON 备份。',
      adminOnlyWarning: '修改设置需要访客管理员角色，请在“协作”模块中切换角色。',
      langTitle: '界面语言 (i18n)',
      langDesc: '实时切换全站界面、动态箴言、钻石语音引擎与使用指南。',
      themesTitle: '4 套专属视觉主题',
      themesDesc: '基于语义 CSS 变量调校的高对比度视觉氛围。',
      themeCrystal: '晶莹毛玻璃',
      themeOled: '深黑 OLED',
      themePink: '电竞霓虹粉',
      themeBlue: '电竞赛博蓝',
      hapticsTitle: '界面触感音效 (Base64)',
      hapticsDesc: '5 种柔和优雅的 Base64/WebAudio 点击与导航音效。',
      hapticsToggle: '开启触感音效',
      uploadAudio: '上传本地音频',
      pasteBase64: '粘贴自定义 Base64',
      base64NamePlaceholder: '音效名称',
      base64DataPlaceholder: 'data:audio/wav;base64,... 或 Base64 字符串',
      addBase64Btn: '添加音效',
      packsTitle: '离线语言包与资源包',
      packsDesc: '本地缓存语音词典及 3 套实用离线生产力资源包。',
      downloadPack: '离线缓存',
      packCached: '已离线安装',
      dataTitle: '数据管理 (IndexedDB)',
      dataDesc: '完全自主地导出、导入或清空本地数据库。',
      exportJson: '导出 JSON 备份',
      importMerge: '导入（合并）',
      importReplace: '导入（替换）',
      wipeBtn: '清除缓存并清空数据',
      wipeConfirm1: '确定要清除所有本地数据与 Service Worker 缓存吗？',
      wipeConfirm2: '二次确认：若未导出 JSON 备份，此操作不可撤销。',
      wipeFinalBtn: '确认永久清空',
      restoreTitle: '同步前恢复点 (最多 5 个)',
      restoreDesc: '在连接 Google 云同步覆盖数据前自动创建本地快照，保留最近 5 个恢复点。',
      restoreCreateBtn: '立即创建恢复点',
      restoreEmpty: '暂无恢复点。登录 Google 进行云同步前将自动创建。',
      restoreBtn: '恢复此版本',
      restoreReasonPreSync: 'Google 同步前',
      restoreReasonManual: '手动快照',
      restoreSuccess: '已从所选恢复点还原本地数据。',
      restoreCreated: '恢复点已保存至本地 IndexedDB。',
      accountTitle: '账号与欢迎页',
      switchAccount: '返回登录欢迎页',
      autoSyncMediaTitle: '自动同步多媒体文件',
      autoSyncMediaDesc: '默认关闭：图片、PDF 与音频文件在上传至云端前需手动确认。',
      autoSyncMediaToggle: '自动同步多媒体',
    },
    attachments: {
      title: '附件',
      attachImage: '图片',
      attachPdf: '轻量 PDF',
      recordVoice: '语音笔记',
      stopRecording: '停止',
      uploadAudio: '上传音频',
      addLink: '链接',
      urlPlaceholder: 'https://example.com/resource',
      linkTitlePlaceholder: '链接标题（可选）',
      confirmLink: '添加',
      preview: '预览',
      download: '下载',
      openLink: '打开链接',
      remove: '移除',
      retrySync: '重试同步',
      statusLocal: '本地',
      statusSynced: '已同步',
      statusPending: '待同步',
      statusError: '错误',
      loading: '正在本地 IndexedDB 处理附件…',
      empty: '暂无附件。可添加压缩图片、轻量 PDF、语音笔记或网页链接。',
      recording: '正在录制语音笔记…',
      compressing: '正在压缩图片…',
      compressedBadge: '已压缩',
      errMicUnavailable: '当前浏览器不支持麦克风录音。',
      errMicDenied: '麦克风权限被拒绝，请开启后录制语音笔记。',
      syncMediaBtn: '同步',
      syncMediaConfirmTitle: '同步此文件',
      syncMediaYes: '是',
      syncMediaNo: '否',
      syncMediaQueued: '文件已加入同步队列。',
    },
    agentSkills: {
      title: '代理技能 (Skills)',
      subtitle: '支持上传 .md、.json、.skill 文件（最多 200 个），可同时启用多个并随时编辑。',
      uploadBtn: '上传技能',
      limitLabel: '最多 200 个',
      limitReached: '已达上限：最多 200 个技能。',
      invalidFormat: '不支持的文件格式，仅支持 .md、.json 与 .skill。',
      activeLabel: '已启用',
      enableAll: '全部启用',
      disableAll: '全部停用',
      emptyState: '暂无技能文件。请从设备选择 .md、.json 或 .skill 文件上传。',
      nameLabel: '名称',
      descLabel: '简介',
      contentLabel: '指令 / 内容',
      editSkillTitle: '编辑技能',
      activeBadge: '已启用',
      inactiveBadge: '未启用',
      uploadedCount: '个技能已添加。',
      searchPlaceholder: '搜索技能...',
      showPanel: '技能',
      hidePanel: '收起技能',
      skillsAppliedLabel: '已应用技能',
    },
    sortAndFilter: {
      sortLabel: '排序',
      filterLabel: '筛选',
      dateDesc: '最新优先',
      dateAsc: '最早优先',
      scheduledAsc: '即将到期',
      modifiedDesc: '最近修改',
      sizeDesc: '体积最大',
      titleAsc: '标题 (A–Z)',
      all: '全部',
      pinnedOnly: '已置顶',
      floatingOnly: '悬浮中',
      withAttachments: '含附件',
      activeOnly: '进行中',
      inactiveOnly: '已完成 / 已暂停',
      noMatches: '没有符合当前筛选或搜索条件的项目。',
      resetFilters: '清除筛选',
    },
    globalSearch: {
      placeholder: '搜索笔记、闹钟、提醒...',
      suggestionsLabel: '推荐词',
      resultsLabel: '搜索结果',
      recentLabel: '最近记录',
      noResults: '未找到相关内容。',
      clearLabel: '清空搜索',
      openSearchLabel: '打开全局搜索',
      types: {
        note: '笔记',
        alarm: '闹钟',
        reminder: '提醒',
        link: '链接',
        rss: 'RSS',
        voice: '语音',
        mindmap: '脑图',
        sandbox: '应用',
      },
    },
  },
};
