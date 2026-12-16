(function () {
  function createInitialState() {
    return {
      role: "l1", // l1 | l2 | partner | org_admin
      sidebarCollapsed: false,
      sectionProjectsOpen: true,
      sectionRecentOpen: true,
      expandedProjects: { "proj-portal": true, "proj-bot": false, "proj-school15": false },

      // Текущий навигационный маршрут в W1-W4: w1_chat | w1_project | w2_tasks | w3_reports | w4_profile
      activeView: "w1_chat",
      activeProjectId: "proj-portal",
      activeChatId: "chat-portal-auth",
      selectedProjectOverviewId: "proj-portal",

      // Служебные стендовые условия (не часть целевого UI)
      stopRuleActive: true,
      aiUnavailable: false,
      ouViewState: "incident", // incident | healthy | unavailable (для W5)
      l2BlindReviewerMode: false, // симуляция входа как независимый L2-2 (T19)

      // Настройки компактного раскрывателя подключения модуля в W1
      connDrawerOpen: false,

      // Вкладки и выборы экранов W2-W4
      w2Tab: {
        l1: "my",
        l2: "review",
        partner: "orders"
      },
      w3Tab: {
        l1: "drafts",
        l2: "incoming",
        partner: "verdicts"
      },
      selectedTaskId: "task-portal-v12",
      selectedReportId: "rep-portal-v12",
      showFullShaProject: false,
      showFullShaReport: false,

      users: {
        l1: { id: "C-027", name: "Антон Петров", title: "Стажер L1 · смена 1", group: "ОмГТУ ИБ-231" },
        l2: { id: "L2-01", name: "Дмитрий Морозов", title: "Старший эксперт / Наставник L2", group: "SOC Омск" },
        partner: { id: "P-09", name: "Елена Соколова", title: "Заказчик · Разработчик ПО", group: "ООО Цифра-Омск" },
        org_admin: { id: "OU-ADM-15", name: "Сергей Волков", title: "Администратор ОУ · Школа N15", group: "Школа N15 г. Омск" }
      },

      projects: [
        {
          id: "proj-portal",
          code: "П-028",
          title: "Портал колледжа",
          ownerId: "P-09",
          admission: "DNS TXT + NDA подтвержден",
          admissionValid: true,
          targetUrl: "https://sandbox-portal.omsk-edu.local",
          runtimeType: "URL + Docker",
          standStatus: "connected", // connected | error
          selectedVersionId: "v1.2",
          versions: [
            {
              id: "v1.2",
              label: "v1.2",
              sha256: "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b",
              autoRunId: "ПР-094",
              openDefects: 2,
              manualRetestDone: false,
              passportId: null,
              statusText: "На проверке (есть дефекты)"
            },
            {
              id: "v1.3",
              label: "v1.3",
              sha256: "9f84b2c710e481a9c5b22f1074a3e8c456019d771a0e324b8f19c87a114dc210",
              autoRunId: "ПР-095",
              openDefects: 0,
              manualRetestDone: false,
              passportId: null,
              statusText: "Чистый автопрогон (ждет ручного ре-теста L1)"
            }
          ]
        },
        {
          id: "proj-bot",
          code: "П-034",
          title: "Чат-бот аптеки",
          ownerId: "P-09",
          admission: "NDA закрытый заказ (до 18.12)",
          admissionValid: true,
          targetUrl: "docker://omsk-med/pharmacy-bot:1.0",
          runtimeType: "Docker-контейнер",
          standStatus: "connected",
          selectedVersionId: "v1.0",
          versions: [
            {
              id: "v1.0",
              label: "v1.0",
              sha256: "7c12d9981f402a5b660011e87344ab9012f34a6677889900ccddeeff11223344",
              autoRunId: "ПР-101",
              openDefects: 1,
              manualRetestDone: false,
              passportId: null,
              statusText: "Ожидает разбора (промпт-инъекция)"
            }
          ]
        },
        {
          id: "proj-school15",
          code: "ОУ-015",
          title: "Школа N15 (шлюз)",
          ownerId: "OU-ADM-15",
          admission: "Договор сопровождения ОУ",
          admissionValid: true,
          targetUrl: "collector://ou-015.omsk.local",
          runtimeType: "Коллектор ОУ (M1)",
          standStatus: "connected",
          selectedVersionId: "ou-live",
          versions: [
            {
              id: "ou-live",
              label: "И-1042",
              sha256: "0000000000000000000000000000000000000000000000000000000000001042",
              autoRunId: "СОБ-1042",
              openDefects: 1,
              manualRetestDone: false,
              passportId: null,
              statusText: "Ожидает проверки последнего ответа ОУ"
            }
          ]
        }
      ],

      chats: [
        {
          id: "chat-portal-auth",
          projectId: "proj-portal",
          pinnedVersion: "v1.2",
          taskId: "task-portal-v12",
          title: "Аудит авторизации",
          blindNoAi: false,
          draftText: "",
          techMode: "finding", // collapsed | finding | stand | logs
          selectedFindingId: "f-idor",
          logsTab: "raw", // raw | agent
          logsQuery: "",
          logsSource: "all",
          logsPeriod: "today_09",
          agentOp: null,
          messages: [
            {
              id: "m1",
              author: "Вы",
              time: "09:14",
              text: "Проверь разграничение прав доступа и целостность токенов на стенде Портала колледжа v1.2."
            },
            {
              id: "m2",
              author: "КиберЩит (Агент)",
              time: "09:15",
              text: "Первичный анализ и проверка стенда завершены. Найдены 2 критичные проблемы в сборке v1.2.",
              findings: [
                {
                  id: "f-idor",
                  severity: "Крит",
                  title: "IDOR: чтение чужого расписания",
                  location: "routes/schedule.ts:61",
                  diff: "- return db.getSchedule(req.params.groupId)\n+ if (req.user.groupId !== req.params.groupId) return res.status(403).end()\n+ return db.getSchedule(req.params.groupId)",
                  poc: "GET /api/group/14 -> 200 OK (получены 24 записи другой группы)"
                },
                {
                  id: "f-jwt",
                  severity: "Выс",
                  title: "Принятие JWT без проверки подписи alg=none",
                  location: "middleware/auth.ts:28",
                  diff: "- jwt.decode(token)\n+ jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })",
                  poc: "Authorization: Bearer eyJhbGciOiJub25lIn0... -> 200 OK (роль изменена на admin)"
                }
              ]
            }
          ]
        },
        {
          id: "chat-portal-retest",
          projectId: "proj-portal",
          pinnedVersion: "v1.3",
          taskId: "task-portal-v13",
          title: "Повторная проверка v1.3",
          blindNoAi: false,
          draftText: "",
          techMode: "collapsed",
          selectedFindingId: null,
          logsTab: "raw",
          logsQuery: "",
          logsSource: "all",
          logsPeriod: "today_09",
          agentOp: null,
          messages: [
            {
              id: "m-rt-1",
              author: "Система",
              time: "13:50",
              text: "Чат жестко привязан к новой сборке v1.3 (ПР-095). Предыдущие чаты по v1.2 сохранены отдельно в истории. Выполните ручной ре-тест закрытия IDOR и JWT перед выпуском КиберПаспорта."
            }
          ]
        },
        {
          id: "chat-bot-prompt",
          projectId: "proj-bot",
          pinnedVersion: "v1.0",
          taskId: "task-bot-v10",
          title: "Проверка системного промпта",
          blindNoAi: false,
          draftText: "",
          techMode: "collapsed",
          selectedFindingId: null,
          logsTab: "raw",
          logsQuery: "",
          logsSource: "all",
          logsPeriod: "today_09",
          agentOp: null,
          messages: [
            {
              id: "m-bot-1",
              author: "КиберЩит (Агент)",
              time: "10:05",
              text: "Модуль готов к тестированию промпт-инъекций и проверки на несанкционированные внешние вызовы (v1.0)."
            }
          ]
        },
        {
          id: "chat-ou-1042",
          projectId: "proj-school15",
          pinnedVersion: "И-1042",
          taskId: "task-ou-1042",
          title: "Инцидент 502 (/auth)",
          blindNoAi: false,
          draftText: "",
          techMode: "logs",
          selectedFindingId: null,
          logsTab: "raw",
          logsQuery: "",
          logsSource: "all",
          logsPeriod: "today_09",
          agentOp: null,
          messages: [
            {
              id: "m-ou-1",
              author: "КиберЩит (Агент)",
              time: "09:20",
              text: "Выявлено 4 ошибки 502 Bad Gateway на шлюзе Школы N15 (/auth). Предполагаемая причина: истекший TLS-сертификат. Для сверки проверьте вкладку «Исходные обезличенные события» в развернутых логах."
            }
          ]
        },
        {
          id: "chat-recent-nginx",
          projectId: null,
          pinnedVersion: "Вне проекта",
          taskId: null,
          title: "Проверка конфига nginx",
          blindNoAi: false,
          draftText: "",
          techMode: "collapsed",
          selectedFindingId: null,
          logsTab: "raw",
          logsQuery: "",
          logsSource: "all",
          logsPeriod: "today_09",
          agentOp: null,
          messages: [
            {
              id: "m-rec-1",
              author: "Вы",
              time: "08:50",
              text: "Какой заголовок нужно добавить для защиты от clickjacking в типовом конфиге школы?"
            },
            {
              id: "m-rec-2",
              author: "КиберЩит (Агент)",
              time: "08:50",
              text: "Добавьте X-Frame-Options: SAMEORIGIN и директиву frame-ancestors 'self' в Content-Security-Policy. Примечание: в этот свободный чат запрещено прикреплять материалы контрольных зачетных задач (T06)."
            }
          ]
        },
        {
          id: "chat-exam-1049",
          projectId: null,
          pinnedVersion: "Зачетная (И-1049)",
          taskId: "task-exam-1049",
          title: "Зачет: Шлюз ИТ-колледжа (без ИИ)",
          blindNoAi: true,
          hiddenInRecent: true,
          draftText: "",
          techMode: "logs",
          selectedFindingId: null,
          logsTab: "raw",
          logsQuery: "",
          logsSource: "all",
          logsPeriod: "today_09",
          agentOp: null,
          examNotesCause: "",
          examNotesPlan: "",
          messages: [
            {
              id: "m-ex-1",
              author: "Система аттестации",
              time: "09:33",
              text: "Серверная изоляция режима без ИИ активна (И-1049). Вызовы ИИ, старые подсказки и перенос контекста этого инцидента в другие чаты заблокированы сервером. Изучите исходные обезличенные события и сформируйте собственный вывод."
            }
          ]
        }
      ],

      rawLogs: [
        {
          id: "log-1",
          time: "09:15:02",
          source: "sch-ou015-gw",
          projectId: "proj-school15",
          taskId: "task-ou-1042",
          rawText: "nginx proxy-015: SSL_do_handshake() failed (cert expired) on /auth [PII masked]",
          agentNote: "Отнесено к инциденту И-1042 (сбой TLS /auth)",
          aiTaggedNoise: false
        },
        {
          id: "log-2",
          time: "09:17:40",
          source: "sch-ou015-gw",
          projectId: "proj-school15",
          taskId: "task-ou-1042",
          rawText: "canary-probe: synthetic auth check -> HTTP 502 (missed by filter rule #12)",
          agentNote: "Помечено моделью как шум (потенциальный критический пропуск!)",
          aiTaggedNoise: true
        },
        {
          id: "log-3",
          time: "09:24:02",
          source: "collector-m1",
          projectId: "proj-school15",
          taskId: "task-ou-1042",
          rawText: "plan_reply msg-89f2a: OU-ADM-15 подтвердил обновление сертификата",
          agentNote: "Ожидает подтверждения проверки порта 443 со стороны L2",
          aiTaggedNoise: false
        },
        {
          id: "log-4",
          time: "09:31:02",
          source: "it-college-fw",
          projectId: null,
          taskId: "task-exam-1049",
          rawText: "sshd: 412 failed password attempts for deploy-svc from 198.51.100.42",
          agentNote: null, // В режиме blind_no_ai выводы ИИ не передаются сервером!
          aiTaggedNoise: false
        },
        {
          id: "log-5",
          time: "09:32:18",
          source: "it-college-fw",
          projectId: null,
          taskId: "task-exam-1049",
          rawText: "ufw audit: port 22/tcp ALLOW IN Anywhere on public interface",
          agentNote: null,
          aiTaggedNoise: false
        },
        {
          id: "log-6",
          time: "09:12:11",
          source: "sandbox-portal",
          projectId: "proj-portal",
          taskId: "task-portal-v12",
          rawText: "GET /api/group/14 by user_group=11 -> HTTP 200 (24 records returned)",
          agentNote: "Подтверждено воспроизведение IDOR (находка F-01)",
          aiTaggedNoise: false
        }
      ],

      tasks: [
        {
          id: "task-portal-v12",
          title: "Аудит прав доступа и токенов (v1.2)",
          projectId: "proj-portal",
          versionLabel: "v1.2",
          kind: "audit", // audit | retest | incident | blind_exam
          statusForL1: "my", // available | my | submitted
          assigneeL1: "C-027",
          chatId: "chat-portal-auth",
          ttlHoursLeft: 21,
          blindNoAi: false,
          partnerStatus: "В работе у стажера",
          slaText: "Осталось 21 ч (бронь 24ч)",
          assignmentHistory: [
            { member: "C-027 (Петров А.)", started: "16.12 09:10", ended: null }
          ]
        },
        {
          id: "task-exam-1049",
          title: "И-1049 · Аномальный перебор SSH (ИТ-колледж)",
          projectId: null,
          versionLabel: "Зачет 0-6",
          kind: "blind_exam",
          statusForL1: "my", // Назначена наставником сразу в Мои задачи!
          assigneeL1: "C-027",
          chatId: "chat-exam-1049",
          ttlHoursLeft: 14,
          blindNoAi: true,
          assignedByMentor: "L2-01 (Морозов Д.)",
          partnerStatus: null,
          slaText: "Контрольная без ИИ (назначена наставником)",
          assignmentHistory: [
            { member: "C-027 (Петров А.)", started: "16.12 09:30", ended: null }
          ]
        },
        {
          id: "task-bot-v10",
          title: "Чат-бот аптеки (NDA закрытый заказ) · v1.0",
          projectId: "proj-bot",
          versionLabel: "v1.0",
          kind: "audit",
          statusForL1: "available",
          assigneeL1: null,
          chatId: "chat-bot-prompt",
          ttlHoursLeft: 24,
          blindNoAi: false,
          ndaInviteOnly: true,
          partnerStatus: "Ищет стажера (NDA допускает L2)",
          slaText: "Свободно (срок заказа до 18.12)",
          assignmentHistory: []
        },
        {
          id: "task-ou-1042",
          title: "И-1042 · Сбой входа ОУ-015 (/auth)",
          projectId: "proj-school15",
          versionLabel: "И-1042",
          kind: "incident",
          statusForL1: "available",
          assigneeL1: null,
          chatId: "chat-ou-1042",
          ttlHoursLeft: 24,
          blindNoAi: false,
          partnerStatus: null,
          slaText: "Свободно (ожидание проверки ответа ОУ)",
          assignmentHistory: []
        },
        {
          id: "task-portal-v13",
          title: "Повторная проверка исправлений (v1.3)",
          projectId: "proj-portal",
          versionLabel: "v1.3",
          kind: "retest",
          statusForL1: "available",
          assigneeL1: null,
          chatId: "chat-portal-retest",
          ttlHoursLeft: 24,
          blindNoAi: false,
          partnerStatus: "Ожидает ручного ре-теста L1",
          slaText: "Допущена (ПР-095 чистый)",
          assignmentHistory: []
        }
      ],

      reports: [
        {
          id: "rep-portal-v12",
          projectId: "proj-portal",
          versionLabel: "v1.2",
          taskId: "task-portal-v12",
          title: "Портал колледжа · Аудит v1.2",
          authorL1: "Антон Петров (С-027)",
          mentorL2: "Дмитрий Морозов (подвязан автоматически)",
          lifecycleState: "draft", // draft | submitted | returned | verdict_sent | passport_issued
          blindNoAi: false,
          artifacts: [
            "Находка F-01: IDOR в routes/schedule.ts:61 (diff патча)",
            "Доказательство PoC: GET /api/group/14 -> 200 OK (24 записи)",
            "Лог 09:12:11 (sandbox-portal)"
          ],
          draftSummary: "Обнаружен несанкционированный доступ к расписанию чужой группы (IDOR) и прием неподписанных токенов. Рекомендуется добавить проверку groupId и белый список алгоритмов JWT.",
          revisions: [
            {
              rev: 1,
              time: "15.12 17:40",
              status: "Возвращено наставником",
              note: "Первая редакция без PoC-запроса. Приложите точный ответ HTTP и дифф исправления.",
              summarySnapshot: "Найдены ошибки авторизации, требуется доработка."
            }
          ],
          customerVerdictText: "",
          nkckiReceipt: null
        },
        {
          id: "rep-exam-1049",
          projectId: null,
          versionLabel: "И-1049 (без ИИ)",
          taskId: "task-exam-1049",
          title: "Зачет без ИИ: Шлюз ИТ-колледжа (И-1049)",
          authorL1: "Антон Петров (С-027)",
          mentorL2: "Дмитрий Морозов (подвязан автоматически)",
          lifecycleState: "submitted",
          blindNoAi: true,
          artifacts: [
            "Сырой лог 09:31:02: sshd 412 failed attempts (deploy-svc)",
            "Сырой лог 09:32:18: ufw port 22/tcp open Anywhere"
          ],
          draftSummary: "Зафиксирован подбор пароля по SSH из внешней сети. Порт 22 открыт для всех адресов. План мер: закрыть порт 22 на внешний периметр, включить fail2ban и вход по ключам.",
          revisions: [
            {
              rev: 1,
              time: "16.12 10:05",
              status: "Отправлено на оценку (рубрика 0-6)",
              note: "Первичная сдача без помощи ИИ.",
              summarySnapshot: "Зафиксирован подбор пароля по SSH..."
            }
          ],
          // Независимая оценка (T19)
          assessment: {
            scoreL2_1: 5,
            reviewerL2_1: "L2-01 (Морозов Д.)",
            requiresIndependentRecheck: true,
            scoreL2_2: null,
            reviewerL2_2: null,
            scosExportedAt: null,
            consentForScos: true
          },
          customerVerdictText: "",
          nkckiReceipt: null
        },
        {
          id: "rep-ou-1042",
          projectId: "proj-school15",
          versionLabel: "И-1042",
          taskId: "task-ou-1042",
          title: "Инцидент ОУ-015: Сбой TLS на шлюзе (/auth)",
          authorL1: "Смена N2",
          mentorL2: "Дмитрий Морозов",
          lifecycleState: "submitted",
          blindNoAi: false,
          artifacts: [
            "Событие 09:15:02 proxy-015 SSL handshake failed",
            "Ответ ОУ-ADM-15 (msg-89f2a, 09:24): сертификат обновлен"
          ],
          draftSummary: "Администратор Школы N15 подтвердил обновление сертификата. Требуется контрольная проверка узла и закрытие (или отправка карточки НКЦКИ 187-ФЗ при статусе КИИ).",
          revisions: [
            {
              rev: 1,
              time: "16.12 09:28",
              status: "Ожидает решения L2",
              note: "Передано после ответа ОУ.",
              summarySnapshot: "Сертификат обновлен администратором ОУ."
            }
          ],
          customerVerdictText: "",
          nkckiReceipt: null
        }
      ],

      // W4 Профиль и гранулярные согласия 152-ФЗ (задел)
      practiceEntries: [
        { id: "pr-1", title: "Аудит учебного портала v1.1", source: "Проверка сборки", date: "10.12.2026", score: "Принято L2" },
        { id: "pr-2", title: "Контрольный разбор инцидента (без ИИ)", source: "Аттестация смены", date: "16.12.2026", score: "5/6 (ожидает L2-2)" }
      ],
      consents152: [
        { id: "c-r04", employer: "Партнер Р-04 (ИТ-Безопасность Омск)", active: true, history: "Выдано 12.12.2026" },
        { id: "c-r02", employer: "Партнер Р-02 (Регион-Софт)", active: false, history: "Отозвано стажером 15.12.2026" }
      ],

      // W5 Инцидент для Админа ОУ (T02, T14, T17)
      ouCabinet: {
        orgName: "Школа N15 г. Омск",
        incidentId: "И-1042",
        issueHeadline: "Сбой входа в электронный журнал (истек сертификат безопасности)",
        issueExplain: "При открытии страницы входа появляется ошибка соединения. Персональные данные учеников не затронуты.",
        steps: [
          "Обновите сертификат безопасности на входном веб-сервере школы.",
          "Перезапустите службу nginx командой systemctl reload nginx.",
          "Нажмите кнопку ниже, чтобы центр автоматически перепроверил доступность входа."
        ],
        commentDraft: "",
        lastReplyId: null,
        lastReplyTime: null,
        verificationStatus: "Ожидает подтверждения от школы",
        bufferCountOffline: 10
      }
    };
  }

  window.CYBERSHIELD_PROTO_DATA = {
    createInitialState: createInitialState
  };
})();
