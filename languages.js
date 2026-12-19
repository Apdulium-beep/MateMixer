// Russian source | English | Spanish | Portuguese | German | French | Chinese | Japanese
const translations=Object.fromEntries(`
Настройки|Settings|Ajustes|Ajustes|Einstellungen|Réglages|设置|設定
Язык|Language|Idioma|Idioma|Sprache|Langue|语言|言語
Тема|Theme|Tema|Tema|Design|Thème|主题|テーマ
Регуляторы|Controls|Controles|Controles|Regler|Commandes|控制器|コントロール
По теме|Theme default|Según tema|Padrão do tema|Wie Design|Selon le thème|跟随主题|テーマに合わせる
Вертикальные|Vertical|Verticales|Verticais|Vertikal|Verticaux|垂直|縦型
Капсулы|Capsules|Cápsulas|Cápsulas|Kapseln|Capsules|胶囊|カプセル
Горизонтальные|Horizontal|Horizontales|Horizontais|Horizontal|Horizontaux|水平|横型
Круговые|Dials|Diales|Rotativos|Drehregler|Rotatifs|旋钮|ノブ
Применить|Apply|Aplicar|Aplicar|Übernehmen|Appliquer|应用|適用
Микшер|Mixer|Mezclador|Mixer|Mixer|Mixeur|混音器|ミキサー
Плеер|Player|Reproductor|Player|Player|Lecteur|播放器|プレーヤー
Профили|Profiles|Perfiles|Perfis|Profile|Profils|配置|プリセット
Команды|Deck|Panel|Painel|Deck|Actions|快捷键|デッキ
Разделы|Sections|Secciones|Seções|Bereiche|Sections|分区|セクション
В сети|Online|En línea|Online|Online|En ligne|在线|接続中
На весь экран|Full screen|Pantalla completa|Tela cheia|Vollbild|Plein écran|全屏|全画面
Свернуть|Exit full screen|Salir|Sair|Verlassen|Quitter|退出全屏|全画面終了
Вибрация|Feedback|Respuesta|Feedback|Feedback|Retour|反馈|フィードバック
Каналы|Channels|Canales|Canais|Kanäle|Canaux|通道|チャンネル
Общий|Master|General|Geral|Master|Principal|主音量|マスター
Микрофон|Microphone|Micrófono|Microfone|Mikrofon|Micro|麦克风|マイク
Система|System|Sistema|Sistema|System|Système|系统|システム
Приложение|Application|Aplicación|Aplicativo|Anwendung|Application|应用|アプリ
Включить|Unmute|Activar|Ativar|Ein|Activer|取消静音|解除
Отключить|Mute|Silenciar|Silenciar|Stumm|Couper|静音|ミュート
Громкость|Volume|Volumen|Volume|Lautstärke|Volume|音量|音量
дБFS|dBFS|dBFS|dBFS|dBFS|dBFS|dBFS|dBFS
Игры|Gaming|Juegos|Jogos|Spiele|Jeux|游戏|ゲーム
Работа|Work|Trabajo|Trabalho|Arbeit|Travail|工作|仕事
Ночь|Night|Noche|Noite|Nacht|Nuit|夜间|夜間
Сохранить|Save|Guardar|Salvar|Speichern|Enregistrer|保存|保存
Сохранено|Saved|Guardado|Salvo|Gespeichert|Enregistré|已保存|保存済み
Закрыть|Close|Cerrar|Fechar|Schließen|Fermer|关闭|閉じる
＋ Добавить|＋ Add|＋ Añadir|＋ Adicionar|＋ Neu|＋ Ajouter|＋ 添加|＋ 追加
Изменить|Edit|Editar|Editar|Bearbeiten|Modifier|编辑|編集
Сбросить|Reset|Restablecer|Redefinir|Zurücksetzen|Réinitialiser|重置|リセット
Готово|Done|Listo|Pronto|Fertig|Terminé|完成|完了
Выберите кнопку|Select a key|Elige una tecla|Escolha um botão|Taste wählen|Choisir une touche|选择按钮|ボタンを選択
Новая кнопка|New key|Nueva tecla|Novo botão|Neue Taste|Nouvelle touche|新按钮|新規ボタン
Изменить кнопку|Edit key|Editar tecla|Editar botão|Taste ändern|Modifier la touche|编辑按钮|ボタン編集
Действие|Action|Acción|Ação|Aktion|Action|操作|操作
Название|Label|Nombre|Nome|Name|Nom|名称|名前
Значок|Icon|Icono|Ícone|Symbol|Icône|图标|アイコン
Свой символ|Custom symbol|Símbolo|Símbolo|Eigenes Symbol|Symbole|自定义符号|カスタム記号
Цвет|Color|Color|Cor|Farbe|Couleur|颜色|色
Позиция|Position|Posición|Posição|Position|Position|位置|位置
Удалить|Delete|Eliminar|Excluir|Löschen|Supprimer|删除|削除
В конец|Last|Final|Final|Ende|Fin|最后|最後
Проводник|Files|Archivos|Arquivos|Explorer|Fichiers|文件|ファイル
Параметры|Windows settings|Ajustes de Windows|Configurações|Windows|Windows|系统设置|システム設定
Звук|Sound|Sonido|Som|Ton|Son|声音|サウンド
Калькулятор|Calculator|Calculadora|Calculadora|Rechner|Calculatrice|计算器|電卓
Блокнот|Notepad|Bloc de notas|Bloco de notas|Editor|Bloc-notes|记事本|メモ帳
Яндекс Музыка|Yandex Music|Yandex Music|Yandex Music|Yandex Music|Yandex Music|Yandex Music|Yandex Music
Пуск / пауза|Play / pause|Reproducir / pausa|Tocar / pausar|Start / Pause|Lecture / pause|播放 / 暂停|再生 / 一時停止
Следующий трек|Next track|Siguiente pista|Próxima faixa|Nächster Titel|Piste suivante|下一首|次の曲
Предыдущий трек|Previous track|Pista anterior|Faixa anterior|Voriger Titel|Piste précédente|上一首|前の曲
Стоп|Stop|Detener|Parar|Stopp|Arrêter|停止|停止
Громче на 5%|Volume +5%|Volumen +5%|Volume +5%|Lauter +5%|Volume +5%|音量 +5%|音量 +5%
Тише на 5%|Volume −5%|Volumen −5%|Volume −5%|Leiser −5%|Volume −5%|音量 −5%|音量 −5%
Вкл. / выкл. звук|Toggle sound|Alternar sonido|Alternar som|Ton umschalten|Basculer le son|切换声音|音声切替
Вкл. / выкл. микрофон|Toggle mic|Alternar micrófono|Alternar microfone|Mikro umschalten|Basculer le micro|切换麦克风|マイク切替
Авто|Auto|Auto|Auto|Auto|Auto|自动|自動
Играет|Playing|Reproduciendo|Tocando|Wiedergabe|En lecture|正在播放|再生中
Пауза|Paused|En pausa|Pausado|Pause|En pause|已暂停|一時停止
Нет воспроизведения|Idle|Inactivo|Inativo|Inaktiv|Inactif|空闲|待機中
Нет активного трека|Nothing playing|Sin reproducción|Nada tocando|Keine Wiedergabe|Aucune lecture|未在播放|再生なし
Включите музыку или видео на ПК|Start music or video on your PC|Reproduce algo en tu PC|Reproduza algo no PC|Medien am PC starten|Lancez un média sur le PC|请在电脑上播放音乐或视频|PCで音楽や動画を再生
Без названия|Untitled|Sin título|Sem título|Ohne Titel|Sans titre|无标题|無題
Перемотка недоступна|Seeking unavailable|No se puede avanzar|Avanço indisponível|Spulen nicht verfügbar|Avance indisponible|无法快进|シーク不可
Нет подключения|Offline|Sin conexión|Offline|Offline|Hors ligne|离线|オフライン
Подключение…|Connecting…|Conectando…|Conectando…|Verbinden…|Connexion…|连接中…|接続中…
Загрузка…|Loading…|Cargando…|Carregando…|Laden…|Chargement…|加载中…|読み込み中…
Нет связи · проверьте QR|Offline · check QR|Sin conexión · verifica QR|Offline · verifique QR|Offline · QR prüfen|Hors ligne · vérifier QR|离线 · 检查二维码|オフライン · QR確認
Отсканируйте QR-код на ПК|Scan the QR code on your PC|Escanea el QR del PC|Leia o QR no PC|QR-Code am PC scannen|Scannez le QR du PC|扫描电脑上的二维码|PCのQRをスキャン
Не удалось сохранить|Could not save|Error al guardar|Erro ao salvar|Speichern fehlgeschlagen|Échec de sauvegarde|保存失败|保存失敗
Сначала сохраните профиль|Save a profile first|Guarda un perfil primero|Salve o perfil primeiro|Zuerst Profil speichern|Enregistrez un profil|请先保存配置|先に保存してください
Отклик при касании|Touch feedback|Respuesta táctil|Resposta ao toque|Touch-Feedback|Retour tactile|触摸反馈|タッチ反応
Вибрация кнопок и ползунков|Vibrate on touch|Vibración táctil|Vibrar ao tocar|Vibration|Vibration tactile|触摸振动|タッチ振動
Проверить вибрацию|Test vibration|Probar vibración|Testar vibração|Vibration testen|Tester la vibration|测试振动|振動テスト
Тихий щелчок на планшете|Soft click on tablet|Clic suave|Clique suave|Leises Klicken|Clic discret|轻触音|操作音
Тест отправляет два длинных импульса.|Two long pulses|Dos pulsos largos|Dois pulsos longos|Zwei lange Impulse|Deux impulsions longues|两次长振动|長い振動を2回
Этот браузер не поддерживает вибрацию. Можно включить звуковой отклик.|No vibration support. Try sound.|Sin vibración. Prueba el sonido.|Sem vibração. Tente o som.|Keine Vibration. Ton verfügbar.|Pas de vibration. Essayez le son.|不支持振动，可开启声音|振動非対応。音をお試しください
`.trim().split('\n').map(line=>{const [key,...values]=line.split('|');return [key,values]}))
Object.assign(translations,Object.fromEntries(`
Для другой программы нажмите «Добавить программу» в окне MateMixer на ПК, затем откройте редактор заново.|Add other apps on the PC in MateMixer, then reopen this editor.|Añade programas en MateMixer del PC y vuelve a abrir el editor.|Adicione apps no PC e reabra o editor.|Apps am PC hinzufügen und Editor neu öffnen.|Ajoutez les applications sur PC et rouvrez cet éditeur.|请在电脑上添加程序，然后重新打开编辑器。|PCでアプリを追加してエディターを開き直してください。
Нет доступных устройств Windows Audio|No audio devices|Sin dispositivos de audio|Sem dispositivos de áudio|Keine Audiogeräte|Aucun appareil audio|没有音频设备|デバイスなし
Нет связи с ПК|PC offline|PC sin conexión|PC offline|PC offline|PC hors ligne|电脑离线|PCオフライン
Повторить|Retry|Reintentar|Repetir|Wiederholen|Réessayer|重试|再試行
Устройство недоступно|Device unavailable|Dispositivo no disponible|Dispositivo indisponível|Gerät nicht verfügbar|Appareil indisponible|设备不可用|デバイスなし
Вернуть 16 стандартных кнопок? Ваши изменения будут удалены.|Restore 16 keys and discard edits?|¿Restaurar las 16 teclas y borrar cambios?|Restaurar os 16 botões e descartar edições?|16 Tasten wiederherstellen und Änderungen löschen?|Rétablir les 16 touches et perdre les modifications ?|恢复16个按钮并放弃更改？|16個のキーに戻して変更を破棄しますか？
Воспроизвести|Play|Reproducir|Reproduzir|Abspielen|Lecture|播放|再生
Следующая страница|Next page|Página siguiente|Próxima página|Weiter|Page suivante|下一页|次へ
Предыдущая страница|Previous page|Página anterior|Página anterior|Zurück|Page précédente|上一页|前へ
Включить звук|Unmute|Activar sonido|Ativar som|Ton an|Activer le son|开启声音|消音解除
Отключить звук|Mute|Silenciar|Silenciar|Stumm|Couper le son|静音|消音
Перемотка|Seek|Buscar|Avançar|Spulen|Avancer|进度|シーク
Источник воспроизведения|Source|Fuente|Fonte|Quelle|Source|来源|ソース
Обложка трека|Cover art|Portada|Capa|Cover|Pochette|封面|ジャケット
Вперёд на 10 секунд|Forward 10 s|Avanzar 10 s|Avançar 10 s|10 s vor|Avancer 10 s|前进10秒|10秒進む
Назад на 10 секунд|Back 10 s|Retroceder 10 s|Voltar 10 s|10 s zurück|Reculer 10 s|后退10秒|10秒戻る
Импульсы отправлены|Test sent. No vibration? Check device settings and hardware.|Prueba enviada. Revisa la vibración del dispositivo.|Teste enviado. Verifique a vibração do dispositivo.|Test gesendet. Gerätevibration prüfen.|Test envoyé. Vérifiez la vibration de l’appareil.|已发送测试，请检查设备振动设置。|送信しました。端末の振動設定を確認してください。
`.trim().split('\n').map(line=>{const [key,...values]=line.split('|');return [key,values]})))
for(const [alias,key] of Object.entries({
 'Ожидание подключения':'Подключение…','Медиаплеер':'Плеер','Общая громкость':'Громкость',
 'Ошибка сохранения. Проверьте подключение.':'Не удалось сохранить',
 'Раскладка изменилась на другом устройстве. Повторите правку.':'Повторить',
 'Раскладка обновилась. Выберите кнопку ещё раз.':'Повторить',
 'Полный экран недоступен':'Устройство недоступно','Нет связи с медиаплеером':'Нет подключения',
 'Плеер не принял команду. Обновляю данные.':'Повторить','Трек сменился. Перемотка отменена.':'Перемотка недоступна',
 'В этом браузере нет поддержки вибрации.':'Этот браузер не поддерживает вибрацию. Можно включить звуковой отклик.',
 'Браузер отклонил запрос вибрации.':'Устройство недоступно','Звуковой отклик недоступен':'Устройство недоступно'
}))translations[alias]=translations[key]
Object.assign(translations,Object.fromEntries(`
Главная|Home|Inicio|Início|Start|Accueil|主页|ホーム
Монитор|Monitor|Monitor|Monitor|Monitor|Moniteur|监控|モニター
Виджеты|Widgets|Widgets|Widgets|Widgets|Widgets|组件|ウィジェット
Виджет|Widget|Widget|Widget|Widget|Widget|组件|ウィジェット
Значки Windows|Windows icons|Iconos de Windows|Ícones do Windows|Windows-Symbole|Icônes Windows|Windows 图标|Windows アイコン
При запуске|Start screen|Pantalla inicial|Tela inicial|Startseite|Écran initial|启动页面|起動画面
Микрофон выключен|Mic muted|Micrófono silenciado|Microfone mudo|Mikro stumm|Micro coupé|麦克风已静音|マイクオフ
Закрепить|Pin apps|Fijar apps|Fixar apps|Anheften|Épingler|固定应用|固定
Закрепите до четырёх приложений. На главной первыми появятся те, для которых хватит места.|Choose up to four apps. The first ones appear when space is limited.|Elige hasta cuatro apps. Las primeras tienen prioridad.|Escolha até quatro apps em ordem de prioridade.|Bis zu vier Apps nach Priorität wählen.|Choisissez jusqu’à quatre applications par priorité.|按优先级选择最多四个应用|優先順に最大4個を選択
Размер|Size|Tamaño|Tamanho|Größe|Taille|大小|サイズ
Компактный|Compact|Compacto|Compacto|Kompakt|Compact|紧凑|小
Обычный|Regular|Normal|Normal|Normal|Normal|标准|標準
Большой|Large|Grande|Grande|Groß|Grand|大|大
Вся ширина|Full width|Ancho completo|Largura total|Volle Breite|Pleine largeur|全宽|全幅
Скрыть|Hide|Ocultar|Ocultar|Ausblenden|Masquer|隐藏|非表示
Перетащите виджеты для перестановки|Drag widgets to swap them|Arrastra para intercambiar|Arraste para trocar|Zum Tauschen ziehen|Faites glisser pour permuter|拖动交换位置|ドラッグで入れ替え
Быстрые команды|Quick actions|Accesos rápidos|Ações rápidas|Schnellzugriff|Raccourcis|快捷操作|ショートカット
Температура GPU|GPU temperature|Temperatura GPU|Temperatura GPU|GPU-Temperatur|Température GPU|显卡温度|GPU 温度
Вентилятор|Fan speed|Ventilador|Ventoinha|Lüfter|Ventilateur|风扇|ファン
Сеть|Network|Red|Rede|Netzwerk|Réseau|网络|ネットワーク
`.trim().split('\n').map(line=>{const [key,...values]=line.split('|');return [key,values]})))
translations['Показать']=['Show','Mostrar','Mostrar','Anzeigen','Afficher','显示','表示']
