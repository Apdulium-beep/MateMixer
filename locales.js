'use strict'
for(const row of `
Макрос|Macro|Macro|Macro|Makro|Macro|宏|マクロ
Последовательность|Sequence|Secuencia|Sequência|Reihenfolge|Séquence|操作顺序|操作の順序
Пауза до шага, мс|Delay before step, ms|Pausa previa, ms|Atraso antes do passo, ms|Wartezeit vor Schritt, ms|Délai avant l’étape, ms|步骤前延迟（毫秒）|実行前の待機時間（ミリ秒）
＋ Шаг|＋ Step|＋ Paso|＋ Passo|＋ Schritt|＋ Étape|＋ 步骤|＋ 手順
Суммарная пауза до 20 секунд|Use at most 20 seconds of delay in total|Pausa total de 20 segundos como máximo|Limite total de 20 segundos|Insgesamt höchstens 20 Sekunden Wartezeit|20 s de délai au maximum au total|总延迟不能超过 20 秒|合計待機時間は20秒以内です
Запись OBS|OBS recording|Grabación OBS|Gravação OBS|OBS-Aufnahme|Enregistrement OBS|OBS 录制|OBS 録画
Пауза записи|Pause recording|Pausar grabación|Pausar gravação|Aufnahme pausieren|Suspendre l’enregistrement|暂停录制|録画を一時停止
Продолжить запись|Resume recording|Reanudar grabación|Retomar gravação|Aufnahme fortsetzen|Reprendre l’enregistrement|继续录制|録画を再開
Эфир OBS|OBS stream|Directo OBS|Transmissão OBS|OBS-Stream|Diffusion OBS|OBS 直播|OBS 配信
Сцена OBS|OBS scene|Escena de OBS|Cena do OBS|OBS-Szene|Scène OBS|OBS 场景|OBS シーン
Начать запись|Start recording|Iniciar grabación|Iniciar gravação|Aufnahme starten|Lancer l’enregistrement|开始录制|録画開始
Остановить запись|Stop recording|Detener grabación|Parar gravação|Aufnahme stoppen|Arrêter l’enregistrement|停止录制|録画停止
Начать эфир|Go live|Iniciar directo|Iniciar transmissão|Stream starten|Lancer le direct|开始直播|配信開始
Завершить эфир|End stream|Finalizar directo|Encerrar transmissão|Stream beenden|Fin du direct|结束直播|配信を終了
Идёт запись|Recording|Grabando|Gravando|Aufnahme läuft|Enregistrement en cours|录制中|録画中
В эфире|Live|En directo|Ao vivo|Live|En direct|直播中|配信中
Запись не запущена|Recording is off|Sin grabación|Sem gravação|Keine Aufnahme|Aucun enregistrement|未开始录制|録画していません
Проверьте пароль OBS на ПК|Check the OBS password on your PC|Comprueba la contraseña OBS en el PC|Confira a senha OBS no PC|OBS-Passwort am PC prüfen|Vérifiez le mot de passe OBS sur le PC|检查电脑上的 OBS 密码|PC で OBS のパスワードを確認
Включите OBS в окне «Android и OBS» на ПК|Enable OBS in Android & OBS on your PC|Activa OBS en Android y OBS del PC|Ative o OBS em Android e OBS no PC|OBS unter Android und OBS am PC aktivieren|Activez OBS dans Android et OBS sur le PC|在电脑的 Android 和 OBS 中启用 OBS|PC の Android と OBS で OBS を有効にしてください
OBS отклонил команду|OBS rejected the command|OBS rechazó la orden|OBS recusou o comando|OBS hat den Befehl abgelehnt|OBS a refusé la commande|OBS 拒绝了命令|OBS が操作を拒否しました
Нет подключения к OBS|OBS offline|OBS sin conexión|OBS desconectado|OBS offline|OBS hors ligne|OBS 未连接|OBS 未接続
Укажите название сцены|Enter a scene name|Indica la escena|Informe o nome da cena|Szenennamen eingeben|Indiquez le nom de la scène|输入场景名称|シーン名を入力
Обновить|Refresh|Actualizar|Atualizar|Aktualisieren|Actualiser|刷新|更新
Включить микрофон|Unmute microphone|Activar micrófono|Ativar microfone|Mikrofon einschalten|Activer le micro|开启麦克风|マイクをオン
Нет вибромотора|No vibration motor detected|No se detectó motor de vibración|Nenhum motor de vibração|Kein Vibrationsmotor erkannt|Aucun moteur de vibration détecté|未检测到振动马达|振動モーターがありません
Микшер Android|Android mixer|Mezclador de Android|Mixer do Android|Android-Mixer|Mixeur Android|Android 混音器|Android ミキサー
Автопрофили|Auto profiles|Perfiles automáticos|Perfis automáticos|Automatische Profile|Profils automatiques|自动配置|自動プリセット
Нет профиля|No saved mix|Sin mezcla|Nenhuma mixagem|Kein Mix gespeichert|Aucun mix enregistré|未保存混音|未保存
Выберите приложение и сохранённый микс. Копия микса будет работать на ПК даже без планшета. Приоритет у активного окна.|Choose an app and a saved mix. A copy runs on the PC even without the tablet. The active window takes priority.|Elige una app y una mezcla. La copia funciona en el PC incluso sin tableta. La ventana activa tiene prioridad.|Escolha o app e a mixagem. Uma cópia funciona no PC sem o tablet. A janela ativa tem prioridade.|App und Mix wählen. Eine Kopie läuft auch ohne Tablet auf dem PC. Das aktive Fenster hat Vorrang.|Sélectionnez une appli et un mix. Une copie fonctionne sur le PC sans tablette. La fenêtre active est prioritaire.|选择应用和已保存的混音。副本可在电脑上独立运行。当前窗口优先。|アプリとミックスを選択。コピーはタブレットなしでも PC で動作します。前面のウィンドウが優先されます。
Программа без пути|App name without path|App sin ruta|App sem caminho|App ohne Pfad|Nom sans chemin|应用名（不含路径）|アプリ名のみ
Спектр|Spectrum|Espectro|Espectro|Spektrum|Spectre|频谱|スペクトラム
Режим ожидания|Standby|En espera|Espera|Ruhemodus|Veille|待机模式|スタンバイ
Вернуться|Back|Volver|Voltar|Zurück|Retour|返回|戻る
мин|min|min|min|Min.|min|分钟|分
Выключено|Off|Desactivado|Desativado|Aus|Désactivé|关闭|オフ
Подсветка и анимации|Lighting & motion|Iluminación y animaciones|Iluminação e animações|Licht und Animationen|Éclairage et animations|灯光与动画|照明とアニメーション
Мягкая|Soft|Suave|Suave|Sanft|Doux|柔和|ソフト
Живая|Live|Dinámica|Dinâmica|Lebendig|Dynamique|灵动|ライブ
Яркая|Vivid|Intensa|Intensa|Intensiv|Intense|鲜艳|鮮やか
Датчики|Sensors|Sensores|Sensores|Sensoren|Capteurs|传感器|センサー
Температура CPU|CPU temperature|Temperatura CPU|Temperatura da CPU|CPU-Temperatur|Température CPU|处理器温度|CPU 温度
Мощность|Power|Potencia|Potência|Leistung|Puissance|功耗|消費電力
Данные Windows|Windows counters|Contadores Windows|Contadores Windows|Windows-Zähler|Compteurs Windows|Windows 计数器|Windows カウンター
Мощность и температура зависят от драйвера NVML|Power and temperature depend on NVML support|Potencia y temperatura según NVML|Potência e temperatura dependem do NVML|Leistung und Temperatur je nach NVML-Unterstützung|Puissance et température selon NVML|功耗和温度取决于 NVML 支持|電力と温度は NVML 対応時のみ
Включите Shared Memory Support в HWiNFO|Enable Shared Memory Support in HWiNFO|Activa Shared Memory Support en HWiNFO|Ative Shared Memory Support no HWiNFO|Shared Memory Support in HWiNFO aktivieren|Activez Shared Memory Support dans HWiNFO|在 HWiNFO 中启用 Shared Memory Support|HWiNFO で Shared Memory Support を有効にする
Запустите RTSS и откройте игру на ПК|Run RTSS and bring the game to the foreground|Inicia RTSS y abre el juego en primer plano|Execute o RTSS e abra o jogo em primeiro plano|RTSS starten und Spiel in den Vordergrund holen|Lancez RTSS et mettez le jeu au premier plan|启动 RTSS 并将游戏切到前台|RTSS を起動してゲームを前面に表示
Свои темы и обои|Themes & wallpaper|Temas y fondos|Temas e fundos|Designs und Hintergrund|Thèmes et fond|主题和壁纸|テーマと壁紙
Мои темы|My themes|Mis temas|Meus temas|Meine Designs|Mes thèmes|我的主题|マイテーマ
Новая тема|New theme|Nuevo tema|Novo tema|Neues Design|Nouveau thème|新建主题|新規テーマ
Акцент|Accent|Acento|Destaque|Akzent|Accent|强调色|アクセント
Скругление|Corners|Esquinas|Cantos|Ecken|Arrondi|圆角|角の丸み
Затемнение|Dimming|Oscurecer|Escurecer|Abdunklung|Assombrissement|调暗|暗さ
Выбрать обои|Choose wallpaper|Elegir fondo|Escolher fundo|Hintergrund wählen|Choisir le fond|选择壁纸|壁紙を選択
Убрать обои|Remove wallpaper|Quitar fondo|Remover fundo|Hintergrund entfernen|Retirer le fond|移除壁纸|壁紙を削除
Фото хранится на этом устройстве. До пяти тем.|Pictures stay on this device. Save up to five themes.|Las fotos se guardan en este dispositivo. Hasta cinco temas.|Fotos ficam neste dispositivo. Até cinco temas.|Bilder bleiben auf diesem Gerät. Bis zu fünf Designs.|Photos sur cet appareil uniquement. Cinq thèmes maximum.|照片保存在本机。最多五个主题。|画像はこの端末に保存。テーマは5件まで。
Выберите JPG, PNG или WebP до 20 МБ|Choose JPG, PNG or WebP up to 20 MB|Elige JPG, PNG o WebP de hasta 20 MB|Escolha JPG, PNG ou WebP de até 20 MB|JPG, PNG oder WebP bis 20 MB|JPG, PNG ou WebP de 20 Mo maximum|请选择不超过 20 MB 的 JPG、PNG 或 WebP|20 MB 以下の JPG、PNG または WebP を選択
До пяти тем|Up to five themes|Hasta cinco temas|Até cinco temas|Bis zu fünf Designs|Cinq thèmes maximum|最多五个主题|テーマは5件まで
`.trim().split('\n')){
  const [name,...values]=row.split('|')
  translations[name]=values
}
