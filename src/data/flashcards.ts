import type {
  AccountabilityPrompt,
  Flashcard,
  ImmigrantCard,
  ImmigrantTtsPhrase,
  QuickPhraseItem,
  WarrantCheckItem,
} from '../types';

export const FLASHCARDS: Flashcard[] = [
  {
    id: 'silence-interpreter-stop',
    category: 'questioning',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: '5th Amendment · Silence & Interpreter',
    accent: 'red',
    headline: 'I AM EXERCISING MY 5TH AMENDMENT RIGHT TO REMAIN SILENT. PLEASE READ.',
    body: 'I am choosing to remain silent under the 5th Amendment and require an attorney (and a qualified interpreter if needed) before any substantive discussion.\n\nPlease do NOT interpret my silence or hand movements as resistance. I am holding this screen up while keeping sole physical possession of my device. Please communicate in writing on your own notepad or wait for counsel and any needed interpreter.',
    legal: 'U.S. Const. Amends. IV, V & VI (Miranda v. Arizona; Berghuis v. Thompkins; Riley v. California).',
    i18n: {
      es: {
        headline: 'EJERZO MI DERECHO DE LA 5.ª ENMIENDA A GUARDAR SILENCIO. POR FAVOR LEA.',
        body: 'Elijo guardar silencio bajo la 5.ª Enmienda y requiero un abogado (y un intérprete calificado si es necesario) antes de cualquier conversación sustantiva.\n\nPor favor NO interprete mi silencio ni mis movimientos como resistencia. Mantengo la posesión física de mi teléfono; comuníquese por escrito en su propia libreta o espere a mi abogado e intérprete.',
      },
      zh: {
        headline: '我行使第五修正案保持沉默的权利。请阅读。',
        body: '我依据第五修正案选择保持沉默，在律师（及如有需要的合格口译员）到场前不进行任何实质性对话。\n\n请勿将我的沉默或手势误解为反抗。我将手机始终握在手中展示，请使用您自己的纸笔书面沟通或等待律师与翻译到场。',
      },
      ar: {
        headline: 'أمارس حقي الدستوري في التزام الصمت بموجب التعديل الخامس. يرجى القراءة.',
        body: 'أختار التزام الصمت بموجب التعديل الخامس وأطلب محاميًا (ومترجمًا مؤهلًا عند الحاجة) قبل أي نقاش جوهري.\n\nيرجى عدم تفسير صمتي أو حركة يدي كمقاومة. أحتفظ بهاتفي في يدي؛ يرجى الكتابة على دفترك الخاص أو انتظار المحامي والمترجم.',
      },
      fr: {
        headline: 'J’EXERCE MON DROIT AU SILENCE (5E AMENDEMENT). VEUILLEZ LIRE.',
        body: 'Je choisis de garder le silence en vertu du 5e Amendement et demande un avocat (et un interprète qualifié si besoin) avant toute discussion de fond.\n\nN’interprétez pas mon silence ni mes gestes comme une résistance. Je garde mon téléphone en main ; utilisez votre propre bloc-notes ou attendez un avocat.',
      },
      vi: {
        headline: 'TÔI THỰC HIỆN QUYỀN IM LẶNG THEO TU CHÍNH ÁN THỨ 5. XIN HÃY ĐỌC.',
        body: 'Tôi chọn giữ im lặng theo Tu chính án thứ 5 và yêu cầu có luật sư (cùng thông dịch viên đủ tiêu chuẩn nếu cần) trước mọi trao đổi nội dung.\n\nXin ĐỪNG hiểu lầm sự im lặng hay cử chỉ tay là chống đối. Tôi giữ điện thoại trên tay; xin viết ra sổ riêng của bạn hoặc chờ luật sư.',
      },
      ko: {
        headline: '수정헌법 제5조에 따른 묵비권을 행사합니다. 읽어주세요.',
        body: '저는 수정헌법 제5조에 따라 묵비권을 선택하며, 실질적인 대화 전에 변호사(및 필요 시 공인 통역사)의 입회를 요구합니다.\n\n침묵이나 손동작을 저항으로 오해하지 마세요. 휴대폰은 제가 직접 들고 있으며, 별도 메모장에 적거나 변호사와 통역사를 기다려 주세요.',
      },
      tl: {
        headline: 'GINAGAMIT KO ANG AKING 5TH AMENDMENT NA KARAPATANG MANAHIMIK. PAKIBASA.',
        body: 'Pinipili kong manahimik sa ilalim ng 5th Amendment at humihiling ako ng abogado (at kwalipikadong interpreter kung kinakailangan) bago ang anumang pag-uusap.\n\nHuwag ituring na paglaban ang aking pananahimik o galaw ng kamay. Hawak ko ang telepono ko; mangyaring sumulat sa sarili mong papel o maghintay ng abogado.',
      },
      ru: {
        headline: 'Я ПОЛЬЗУЮСЬ ПРАВОМ НА МОЛЧАНИЕ ПО 5-Й ПОПРАВКЕ. ПРОЧТИТЕ.',
        body: 'Я выбираю хранить молчание по 5-й поправке и требую адвоката (и при необходимости квалифицированного переводчика) до любого разговора по существу.\n\nПожалуйста, не принимайте моё молчание или движения рук за сопротивление. Телефон остаётся у меня; пишите в своём блокноте или дождитесь адвоката.',
      },
      ht: {
        headline: 'MWEN AP ITILIZE DWA 5YÈM AMANNMAN POU RETE AN SILANS. TANPRI LI.',
        body: 'Mwen chwazi rete an silans dapre 5yèm Amannman an epi mwen mande yon avoka (ak yon entèprèt kalifye si sa nesesè) anvan nenpòt diskisyon.\n\nTanpri PA pran silans mwen ni jès men mwen pou rezistans. M ap kenbe telefòn mwen nan men m; ekri sou pwòp papye ou oswa tann avoka a.',
      },
    },
  },
  {
    id: 'questioning-detained-or-free',
    category: 'questioning',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: 'Questioning · Custody Status',
    accent: 'amber',
    headline: 'AM I BEING DETAINED, OR AM I FREE TO LEAVE?',
    body: 'I am remaining calm and choosing to exercise my 5th Amendment right to remain silent.\n\nPlease state clearly whether this is a consensual encounter or an investigative detention. If I am not being detained, I wish to leave peacefully. If I am detained, I invoke my right to silence and to an attorney (and interpreter if needed).',
    legal: 'Terry v. Ohio, 392 U.S. 1 (1968); Florida v. Bostick, 501 U.S. 429 (1991).',
    i18n: {
      es: {
        headline: '¿ESTOY DETENIDO O SOY LIBRE DE IRME?',
        body: 'Mantengo la calma y ejerzo mi derecho a guardar silencio. Indique claramente si estoy detenido o si puedo retirarme pacíficamente. Si estoy detenido, solicito un abogado y un intérprete si es necesario.',
      },
      zh: {
        headline: '我是否被拘留，还是我可以自由离开？',
        body: '我保持冷静并行使沉默权。请明确说明我是否被依法拘留。如果没有被拘留，我希望和平离开；如果被拘留，我要求律师与必要的口译员在场。',
      },
      ar: {
        headline: 'هل أنا محتجز أم أنا حر في المغادرة؟',
        body: 'أنا هادئ وأمارس حقي في الصمت. يرجى التوضيح إن كنت محتجزًا أو حرًا في المغادرة بسلام. إن كنت محتجزًا، أطلب محاميًا ومترجمًا عند الحاجة.',
      },
      fr: {
        headline: 'SUIS-JE DÉTENU OU LIBRE DE PARTIR ?',
        body: 'Je reste calme et j’exerce mon droit au silence. Veuillez préciser clairement si je suis retenu pour enquête ou libre de partir pacifiquement. Si je suis détenu, je demande un avocat et un interprète si besoin.',
      },
      vi: {
        headline: 'TÔI ĐANG BỊ TẠM GIỮ HAY ĐƯỢC TỰ DO RỜI ĐI?',
        body: 'Tôi giữ bình tĩnh và thực hiện quyền im lặng theo Tu chính án thứ 5. Xin cho biết rõ đây là tiếp xúc tự nguyện hay tạm giữ điều tra. Nếu không bị giữ, tôi muốn rời đi ôn hòa; nếu bị giữ, tôi yêu cầu luật sư.',
      },
      ko: {
        headline: '저는 구금된 것입니까, 아니면 가도 됩니까?',
        body: '저는 침착하며 수정헌법 제5조 묵비권을 행사합니다. 임의 동행인지 수사상 구금인지 명확히 밝혀주세요. 구금 상태가 아니라면 평화롭게 떠나고자 하며, 구금 상태라면 변호인과 통역사를 요청합니다.',
      },
      tl: {
        headline: 'NAKADETINE BA AKO O MALAYA NA AKONG UMALIS?',
        body: 'Ako ay kalmado at gumagamit ng karapatan sa 5th Amendment na manahimik. Pakisabi nang malinaw kung ako ay nakadetine o malayang umalis. Kung nakadetine, humihingi ako ng abogado at interpreter kung kailangan.',
      },
      ru: {
        headline: 'Я ЗАДЕРЖАН ИЛИ МОГУ СВОБОДНО УЙТИ?',
        body: 'Я сохраняю спокойствие и пользуюсь 5-й поправкой о праве хранить молчание. Уточните, задержан ли я или могу спокойно уйти. При задержании я требую адвоката и переводчика при необходимости.',
      },
      ht: {
        headline: 'ÈSKE YO KENBE M OSWA M LIB POU M ALE?',
        body: 'Mwen rete kalm epi m ap egzèse dwa 5yèm Amannman pou rete an silans. Tanpri di klèman si m detni oswa si m lib pou m ale ak lapè. Si m detni, mwen mande yon avoka ak yon entèprèt si sa nesesè.',
      },
    },
  },
  {
    id: 'questioning-no-search',
    category: 'questioning',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: '4th Amendment · No Consent to Search',
    accent: 'red',
    headline: 'I DO NOT CONSENT TO ANY SEARCHES OR SURRENDER OF MY DEVICE.',
    body: 'I am displaying this screen from a safe distance while retaining physical possession of my device.\n\nI do not consent to any search of my person, vehicle, bags, home, or electronic device. Without a judge-signed judicial warrant, I refuse permission to take, touch, or unlock my phone.',
    legal: 'U.S. Const. Amend. IV; Riley v. California, 573 U.S. 373 (2014).',
    i18n: {
      es: {
        headline: 'NO CONSIENTO NINGÚN REGISTRO NI ENTREGAR MI TELÉFONO.',
        body: 'Muestro esta pantalla manteniendo mi teléfono en mi poder. No consiento ningún registro de mi persona, vehículo, pertenencias, hogar o dispositivo sin una orden judicial firmada por un juez.',
      },
      zh: {
        headline: '我不同意任何搜查或交出我的设备。',
        body: '我仅保持安全距离展示屏幕并始终持有我的手机。没有法官签署的司法搜查令，我不同意搜查我的人身、车辆、随身物品、住所或拿走、触碰、解锁我的手机。',
      },
      ar: {
        headline: 'لا أوافق على أي تفتيش أو تسليم هاتفي.',
        body: 'أعرض الشاشة من مسافة آمنة مع احتفاظي بهاتفي. لا أوافق على تفتيش شخصي أو سيارتي أو حقائبي أو منزلي أو هاتفي دون أمر قضائي موقّع من قاضٍ.',
      },
      fr: {
        headline: 'JE NE CONSENS À AUCUNE FOUILLE NI À REMETTRE MON APPAREIL.',
        body: 'Je montre cet écran à distance tout en gardant mon téléphone en main. Je ne consens à aucune fouille de ma personne, voiture, sacs, domicile ou appareil sans mandat signé par un juge.',
      },
      vi: {
        headline: 'TÔI KHÔNG ĐỒNG Ý KHÁM XÉT HAY GIAO NỘP ĐIỆN THOẠI.',
        body: 'Tôi chỉ giơ màn hình từ khoảng cách an toàn và giữ nguyên điện thoại trên tay. Không có trát tòa do thẩm phán ký, tôi từ chối mọi việc khám người, xe, túi, nhà hay mở khóa điện thoại.',
      },
      ko: {
        headline: '어떠한 수색이나 휴대폰 제출에도 동의하지 않습니다.',
        body: '휴대폰을 직접 소지한 채 안전 거리에서 화면을 보여드립니다. 판사가 서명한 영장 없이 신체, 차량, 가방, 집, 전자기기를 수색하거나 잠금을 해제하는 데 동의하지 않습니다.',
      },
      tl: {
        headline: 'HINDI AKO PUMAPAYAG SA ANUMANG PAGHALUGHOG O PAGBIBIGAY NG DEVICE.',
        body: 'Ipinapakita ko ang screen habang hawak ko ang aking telepono. Kung walang judicial warrant na pirmado ng hukom, tumatanggi ako sa paghalughog sa akin, sasakyan, bag, bahay, o telepono.',
      },
      ru: {
        headline: 'Я НЕ СОГЛАСЕН НА ОБЫСК И ПЕРЕДАЧУ УСТРОЙСТВА.',
        body: 'Я показываю экран на безопасном расстоянии, сохраняя телефон у себя. Без судебного ордера за подписью судьи я не разрешаю обыск себя, машины, вещей, дома или разблокировку телефона.',
      },
      ht: {
        headline: 'MWEN PA DAKÒ POU YO FOUYE M NI BAY APARÈY MWEN.',
        body: 'Mwen montre ekran sa a a distans pandan m kenbe telefòn mwen nan men m. San yon manda jij siyen, mwen refize pèmisyon pou fouye m, machin mwen, sak mwen, kay mwen, oswa debloke telefòn mwen.',
      },
    },
  },
  {
    id: 'questioning-hands-visible',
    category: 'questioning',
    scenarios: ['car', 'street'],
    badge: 'De-Escalation · Hands Visible',
    accent: 'amber',
    headline: 'MY HANDS ARE VISIBLE. I WILL MOVE SLOWLY TO DE-ESCALATE.',
    body: 'I am cooperating peacefully and pose no threat. I am choosing to remain silent under the 5th Amendment.\n\nBefore I reach for legally required driving documents (if operating a vehicle), please give a clear instruction or write on your own notepad. Please keep flashlights out of my eyes so I can read safely.',
    legal: 'De-escalation & unambiguous non-resistance protect safety and the trial record.',
    i18n: {
      es: {
        headline: 'MIS MANOS ESTÁN VISIBLES. ME MOVERÉ DESPACIO PARA DESESCALAR.',
        body: 'Coopero pacíficamente y no represento amenaza. Ejerzo mi derecho a guardar silencio bajo la 5.ª Enmienda. Antes de alcanzar documentos de manejo obligatorios, dé instrucciones claras o escriba en su libreta.',
      },
      zh: {
        headline: '我的双手可见。我会缓慢动作以缓和局势。',
        body: '我和平配合且不构成威胁，并依据第五修正案保持沉默。在伸手拿取法定驾驶证件前，请发出清晰指示或在您自己的记事本上书写，并避免强光直射眼睛。',
      },
      ar: {
        headline: 'يداي ظاهرتان. سأتحرك ببطء لتهدئة الموقف.',
        body: 'أتعاون بسلام ولا أشكل أي تهديد، وأختار التزام الصمت وفق التعديل الخامس. قبل أن أمد يدي لوثائق القيادة المطلوبة قانونًا، يرجى إعطاء تعليمات واضحة أو الكتابة على دفترك.',
      },
      fr: {
        headline: 'MES MAINS SONT VISIBLES. JE BOUGE LENTEMENT POUR APAISER.',
        body: 'Je coopère pacifiquement sans menace et garde le silence (5e Amendement). Avant que je ne prenne les documents de conduite requis, donnez une instruction claire ou écrivez sur votre bloc-notes.',
      },
      vi: {
        headline: 'HAI TAY TÔI ĐỂ RÕ. TÔI SẼ CỬ ĐỘNG CHẬM ĐỂ HẠ NHIỆT.',
        body: 'Tôi hợp tác ôn hòa, không gây đe dọa và giữ quyền im lặng theo Tu chính án thứ 5. Trước khi lấy giấy tờ lái xe bắt buộc, xin chỉ dẫn rõ ràng hoặc viết ra sổ riêng.',
      },
      ko: {
        headline: '양손이 잘 보입니다. 상황 완화를 위해 천천히 움직이겠습니다.',
        body: '평화롭게 협조하며 위협이 되지 않습니다. 수정헌법 제5조 묵비권을 행사합니다. 운전 서류를 꺼내기 전 명확히 지시하거나 메모장에 적어주세요. 손전등을 눈에 비추지 말아 주세요.',
      },
      tl: {
        headline: 'NAKIKITA ANG MGA KAMAY KO. KIKILOS AKO NANG DAHAN-DAHAN.',
        body: 'Nakikipagtulungan ako nang payapa at gumagamit ng 5th Amendment na pananahimik. Bago ko abutin ang mga dokumento sa pagmamaneho, magbigay ng malinaw na utos o isulat sa iyong notepad.',
      },
      ru: {
        headline: 'МОИ РУКИ ВИДНЫ. Я ДВИГАЮСЬ МЕДЛЕННО ДЛЯ ДЕЭСКАЛАЦИИ.',
        body: 'Я веду себя мирно, не представляю угрозы и храню молчание по 5-й поправке. Прежде чем я достану обязательные водительские документы, дайте чёткое указание или напишите в блокноте.',
      },
      ht: {
        headline: 'MEN MWEN VIZIB. M AP BOUGE DOUSMAN POU KALME SITIYASYON AN.',
        body: 'M ap kolabore ak lapè epi m kenbe silans dapre 5yèm Amannman. Anvan m al chèche papye kondwi yo, tanpri ban m enstriksyon klè oswa ekri sou pwòp papye ou.',
      },
    },
  },
  {
    id: 'car-traffic-stop',
    category: 'questioning',
    scenarios: ['car'],
    badge: 'In a Car · Traffic Stop & Stop-and-ID',
    accent: 'amber',
    headline: 'TRAFFIC STOP: HANDS ON WHEEL. NO CONSENT TO SEARCH.',
    body: 'I am keeping both hands visible on the steering wheel. As the driver, I will reach slowly when instructed to hand over my PHYSICAL driver’s license, registration, and proof of insurance (physical card or accepted digital insurance).\n\nIf lawfully detained in a Stop-and-Identify state (e.g., AZ A.R.S. § 13-2412), I will state my true full name if required—and invoke my 5th Amendment right to remain silent on all other questions. If ordered to exit the vehicle, I will comply calmly without consenting to any search of my vehicle, trunk, or phone.',
    legal: 'Rodriguez v. United States, 575 U.S. 348 (2015); Pennsylvania v. Mimms, 434 U.S. 106 (1977); Hiibel v. Sixth Jud. Dist. Ct., 542 U.S. 177 (2004).',
    i18n: {
      es: {
        headline: 'PARADA DE TRÁNSITO: MANOS AL VOLANTE. SIN CONSENTIMIENTO DE REGISTRO.',
        body: 'Mantengo ambas manos visibles en el volante. Al conducir, entregaré despacio cuando me lo indiquen mi licencia de conducir FÍSICA, registro y comprobante de seguro (tarjeta física o seguro digital aceptado).\n\nEn estados Stop-and-Identify (ej. AZ A.R.S. § 13-2412), daré mi nombre completo real si la ley lo exige en detención legal, y guardo silencio en todo lo demás. Si ordenan bajar del auto, saldré con calma sin consentir ningún registro del vehículo o teléfono.',
      },
      zh: {
        headline: '交通拦停：双手放在方向盘。不同意搜查。',
        body: '我将双手放在方向盘清晰可见。作为司机，按指示缓慢拿取实体驾照原件、车辆登记证及保险证明（实体卡或当地认可的电子保险）。\n\n若在强制报姓名州（如 AZ A.R.S. § 13-2412）被依法扣留，我仅按法律要求报出真实全名，对其余所有问题行使第五修正案沉默权。若被命令下车，我会冷静配合，但不同意搜查车辆、后备箱或手机。',
      },
      ar: {
        headline: 'توقيف مروري: اليدان على المقود. لا موافقة على التفتيش.',
        body: 'أُبقي يديّ ظاهرتين على المقود. بصفتي السائق، سأناول ببطء عند الطلب رخصة القيادة الفعلية وتسجيل المركبة وإثبات التأمين (بطاقة ورقية أو رقمية مقبولة).\n\nفي ولايات طلب الهوية (مثل AZ A.R.S. § 13-2412)، سأذكر اسمي الكامل الحقيقي عند الاحتجاز القانوني إذا تطلب القانون، وألتزم الصمت في الباقي. وإذا طُلب مني النزول سأمتثل بهدوء دون الموافقة على تفتيش السيارة أو الهاتف.',
      },
      fr: {
        headline: 'CONTRÔLE ROUTIER : MAINS SUR LE VOLANT. AUCUN CONSENTEMENT DE FOUILLE.',
        body: 'Je garde les deux mains visibles sur le volant. En tant que conducteur, je remettrai lentement sur instruction mon permis de conduire PHYSIQUE, la carte grise et l’attestation d’assurance.\n\nDans un État Stop-and-Identify (ex. AZ A.R.S. § 13-2412), je déclinerai mon vrai nom complet si requis lors d’une détention légale, et garderai le silence pour toute autre question. Si l’on m’ordonne de sortir, j’obtempérerai calmement sans consentir à aucune fouille.',
      },
      vi: {
        headline: 'DỪNG XE GIAO THÔNG: TAY TRÊN VÔ LĂNG. KHÔNG ĐỒNG Ý KHÁM XE.',
        body: 'Tôi giữ hai tay rõ trên vô lăng. Khi được yêu cầu, tài xế sẽ lấy chậm bằng lái BẢN CỨNG, giấy đăng ký xe và bảo hiểm (thẻ giấy hoặc bản điện tử hợp lệ).\n\nTại tiểu bang Stop-and-Identify (vd AZ A.R.S. § 13-2412), nếu bị tạm giữ hợp pháp tôi chỉ khai họ tên thật nếu luật buộc, và giữ im lặng cho mọi câu hỏi khác. Nếu có lệnh bước ra xe, tôi sẽ chấp hành bình tĩnh nhưng không đồng ý khám xe hay điện thoại.',
      },
      ko: {
        headline: '교통 검문: 핸들 위 양손. 차량 수색에 동의하지 않습니다.',
        body: '양손을 운전대 위에 보이게 둡니다. 운전자일 경우 지시에 따라 천천히 실물 운전면허증, 차량 등록증, 보험 증명을 제시하겠습니다.\n\n신원 고지 의무 주(예: AZ A.R.S. § 13-2412)에서 적법하게 구금된 경우 법적 의무 시 실명만 밝히고 나머지 질문에는 묵비권을 행사합니다. 하차 명령 시 침착히 따르되 차량이나 휴대폰 수색에는 동의하지 않습니다.',
      },
      tl: {
        headline: 'TRAFFIC STOP: KAMAY SA MANIBELA. WALANG PAHINTULOT MAGHALUGHOG.',
        body: 'Nasa manibela ang dalawang kamay ko. Bilang driver, iaabot ko nang marahan kapag inutusan ang aking PISIKAL na driver’s license, rehistro, at insurance.\n\nSa mga Stop-and-Identify states (hal. AZ A.R.S. § 13-2412), ibibigay ko lang ang totoong pangalan kung hinihingi ng batas sa legal na detensyon, at mananahimik sa iba. Kung utusan akong bumaba, susunod ako nang mahinahon nang hindi pumapayag sa paghalughog.',
      },
      ru: {
        headline: 'ОСТАНОВКА АВТО: РУКИ НА РУЛЕ. НЕТ СОГЛАСИЯ НА ОБЫСК.',
        body: 'Держу обе руки на виду на руле. Как водитель, по команде медленно передам ФИЗИЧЕСКОЕ водительское удостоверение, регистрацию и страховку.\n\nВ штатах Stop-and-Identify (напр. AZ A.R.S. § 13-2412) при законном задержании назову только настоящее полное имя, если требует закон, и сохраню молчание по всем остальным вопросам. При приказе выйти из машины выполню спокойно без согласия на обыск.',
      },
      ht: {
        headline: 'KANPE TRAFIK: MEN SOU VOLAN. PA DAKÒ POU FOUYE MACHIN.',
        body: 'Mwen kenbe toude men m vizib sou volan an. Kòm chofè, m ap pran dousman lè yo mande l lisans kondwi FIZIK mwen, anrejistreman ak asirans.\n\nNan eta Stop-and-Identify (egz. AZ A.R.S. § 13-2412), si yo kenbe m legalman m ap bay vrè non konplè m sèlman si lwa egzije sa, epi m rete an silans pou tout rès kesyon. Si yo bay lòd soti nan machin nan, m ap soti ak kalm san m pa dakò pou fouy.',
      },
    },
  },
  {
    id: 'car-passenger-rights',
    category: 'questioning',
    scenarios: ['car'],
    badge: 'In a Car · Passenger Silence & Exit Rules',
    accent: 'blue',
    headline: 'I AM A PASSENGER EXERCISING SILENCE. DO NOT EXTEND THIS STOP.',
    body: 'As a passenger, I invoke my 5th Amendment right to remain silent and do not consent to searches of my person, bag, or phone. If ordered to step out of the vehicle for officer safety, I will comply calmly.\n\nUnless there is individualized reasonable suspicion that I committed a crime (or a valid passenger-citation ID duty), I decline investigative questions or extending this stop, and ask whether I am free to leave.',
    legal: 'Brendlin v. California, 551 U.S. 249 (2007); Maryland v. Wilson, 519 U.S. 408 (1997); Rodriguez v. United States, 575 U.S. 348 (2015).',
    i18n: {
      es: {
        headline: 'SOY PASAJERO Y EJERZO SILENCIO. NO PROLONGUE ESTA PARADA.',
        body: 'Como pasajero, invoco el silencio bajo la 5.ª Enmienda y no consiento registros de mi persona, bolso o teléfono. Si me ordenan salir del auto por seguridad, bajaré con calma. Sin sospecha razonable individualizada en mi contra, rechazo preguntas investigativas o prolongar la parada y pregunto si puedo irme.',
      },
      zh: {
        headline: '我是乘客并保持沉默。请勿无故延长拦停时间。',
        body: '作为乘客，我行使第五修正案沉默权，不同意搜查我的人身、背包或手机。如为安全起见被要求下车，我会冷静配合。除非对我个人有具体犯罪合理怀疑，否则我拒绝回答调查问题或延长拦停，并询问我是否可以离开。',
      },
      ar: {
        headline: 'أنا راكب وأمارس حقي في الصمت. لا تُطل مدة التوقيف.',
        body: 'بصفتي راكبًا، أتمسك بحقي في الصمت ولا أوافق على تفتيشي أو حقيبتي أو هاتفي. إذا أُمرت بالنزول للسلامة سأمتثل بهدوء. ما لم يكن هناك اشتباه معقول فردي ضدي، أرفض الأسئلة التحقيقية وأسأل إن كنت حرًا في المغادرة.',
      },
      fr: {
        headline: 'JE SUIS PASSAGER ET GARDE LE SILENCE. NE PROLONGEZ PAS LE CONTRÔLE.',
        body: 'En tant que passager, j’invoque le silence (5e Amendement) et refuse toute fouille de ma personne, de mon sac ou téléphone. Si l’on m’ordonne de descendre pour sécurité, j’obtempère calmement. Sans soupçon raisonnable individuel, je décline les questions et demande si je peux partir.',
      },
      vi: {
        headline: 'TÔI LÀ HÀNH KHÁCH GIỮ IM LẶNG. KHÔNG KÉO DÀI VIỆC DỪNG XE.',
        body: 'Là hành khách, tôi thực hiện quyền im lặng và không đồng ý khám người, túi hay điện thoại. Nếu được lệnh bước ra ngoài vì an toàn, tôi sẽ tuân thủ bình tĩnh. Nếu không có nghi ngờ hợp lý riêng đối với tôi, tôi từ chối trả lời điều tra và hỏi xem tôi có thể rời đi không.',
      },
      ko: {
        headline: '저는 동승자이며 묵비권을 행사합니다. 검문을 연장하지 마세요.',
        body: '동승자로서 수정헌법 제5조 묵비권을 행사하며 신체, 가방, 휴대폰 수색에 동의하지 않습니다. 안전상 하차 명령이 있으면 침착히 따르겠습니다. 저 개인에 대한 합리적 의심이 없는 한 수사 질문이나 검문 연장에 응하지 않으며 가도 되는지 묻습니다.',
      },
      tl: {
        headline: 'PASAHERO AKO NA NANANAHIMIK. HUWAG PAHABAIN ANG PAGHINTO.',
        body: 'Bilang pasahero, ginagamit ko ang 5th Amendment na pananahimik at hindi pumapayag sa paghalughog sa akin, bag, o telepono. Kung utusan bumaba para sa kaligtasan, susunod ako nang mahinahon. Kung walang hiwalay na hinala sa akin, tumatanggi akong sumagot at nagtatanong kung makakaalis na.',
      },
      ru: {
        headline: 'Я ПАССАЖИР И ХРАНЮ МОЛЧАНИЕ. НЕ ЗАТЯГИВАЙТЕ ОСТАНОВКУ.',
        body: 'Как пассажир, я пользуюсь правом на молчание и не разрешаю обыск себя, сумки или телефона. При приказе выйти из машины для безопасности выйду спокойно. Без индивидуальных обоснованных подозрений против меня я отказываюсь от вопросов и спрашиваю, свободен ли я.',
      },
      ht: {
        headline: 'MWEN SE PASAJE K AP KENBE SILANS. PA PWOLONJE KANPE SA A.',
        body: 'Kòm pasaje, mwen egzèse silans dapre 5yèm Amannman epi m pa dakò pou fouye m, sak mwen oswa telefòn mwen. Si yo bay lòd soti nan machin pou sekirite, m ap soti ak kalm. San sispèk rezonab kont mwen menm, mwen refize kesyon ankèt epi m mande si m lib pou m ale.',
      },
    },
  },
  {
    id: 'street-stop-and-id',
    category: 'questioning',
    scenarios: ['car', 'street'],
    badge: 'Stop-and-Identify · Name-Only Rule',
    accent: 'amber',
    headline: 'IF LAWFULLY DETAINED, I WILL STATE MY NAME ONLY. I INVOKE SILENCE ON EVERYTHING ELSE.',
    body: 'In Stop-and-Identify states (including Arizona A.R.S. § 13-2412), a person lawfully detained upon reasonable suspicion may be required to state their true full name.\n\nBeyond legally required name disclosure during a lawful detention (or physical driver’s license when driving), I invoke my 5th Amendment right to remain silent, decline all investigative questions, and refuse consent to any search.',
    legal: 'Hiibel v. Sixth Judicial District Court, 542 U.S. 177 (2004); A.R.S. § 13-2412; Terry v. Ohio, 392 U.S. 1 (1968).',
    i18n: {
      es: {
        headline: 'SI ESTOY DETENIDO LEGALMENTE, SOLO DIRÉ MI NOMBRE. GUARDO SILENCIO EN TODO LO DEMÁS.',
        body: 'En estados Stop-and-Identify (incluido Arizona A.R.S. § 13-2412), una persona detenida legalmente con sospecha razonable puede estar obligada a indicar su nombre completo real. Más allá del nombre exigido por ley (o licencia física al conducir), invoco silencio bajo la 5.ª Enmienda y rechazo todo registro.',
      },
      zh: {
        headline: '若依法被扣留，我仅依法报出姓名；对其余一切保持沉默。',
        body: '在强制报姓名州（含亚利桑那 A.R.S. § 13-2412），基于合理怀疑被依法拘留者可能必须报出真实全名。除法定姓名要求（及驾车时的实体驾照）外，我对所有调查问题行使第五修正案沉默权并拒绝任何搜查。',
      },
      ar: {
        headline: 'عند الاحتجاز القانوني أذكر اسمي فقط، وألتزم الصمت في كل ما عداه.',
        body: 'في ولايات الإفصاح عن الهوية (ومنها أريزونا A.R.S. § 13-2412)، قد يُلزم المحتجز قانونيًا للاشتباه المعقول بذكر اسمه الكامل الحقيقي. وما عدا الاسم المطلوب قانونًا (أو الرخصة الفعلية عند القيادة)، أتمسك بالصمت وأرفض أي تفتيش.',
      },
      fr: {
        headline: 'EN DÉTENTION LÉGALE, JE DONNE MON NOM SEULEMENT. SILENCE POUR LE RESTE.',
        body: 'Dans les États Stop-and-Identify (dont l’Arizona A.R.S. § 13-2412), une personne légalement détenue peut devoir décliner son vrai nom complet. Au-delà de cette obligation légale (ou du permis physique au volant), j’invoque le silence et refuse toute fouille.',
      },
      vi: {
        headline: 'NẾU BỊ TẠM GIỮ HỢP PHÁP, TÔI CHỈ KHAI TÊN. MỌI CÂU KHÁC TÔI GIỮ IM LẶNG.',
        body: 'Tại các bang Stop-and-Identify (gồm Arizona A.R.S. § 13-2412), người bị tạm giữ hợp pháp dựa trên nghi ngờ hợp lý có thể phải khai họ tên thật. Ngoài việc khai tên theo luật (hoặc bằng lái cứng khi lái xe), tôi giữ im lặng và từ chối khám xét.',
      },
      ko: {
        headline: '적법한 구금 시 성명만 밝히며, 그 외 모든 질문에는 묵비권을 행사합니다.',
        body: '신원 확인 의무 주(애리조나 A.R.S. § 13-2412 포함)에서는 합리적 의심에 따른 적법 구금 시 실명 고지가 요구될 수 있습니다. 법적으로 요구되는 성명(또는 운전 시 실물 면허증) 외에는 수정헌법 제5조 묵비권을 행사하며 수색에 동의하지 않습니다.',
      },
      tl: {
        headline: 'KUNG LEGAL NA NAKADETINE, PANGALAN LANG ANG IBIBIGAY KO. TAHIMIK SA IBA.',
        body: 'Sa mga Stop-and-Identify states (tulad ng Arizona A.R.S. § 13-2412), maaaring kailanganing ibigay ang totoong buong pangalan kapag legal na nakadetine. Bukod dito (o pisikal na lisensya kung nagmamaneho), mananahimik ako at tatanggi sa paghalughog.',
      },
      ru: {
        headline: 'ПРИ ЗАКОННОМ ЗАДЕРЖАНИИ НАЗОВУ ТОЛЬКО ИМЯ. НА ВСЁ ОСТАЛЬНОЕ — МОЛЧАНИЕ.',
        body: 'В штатах Stop-and-Identify (включая Аризону A.R.S. § 13-2412) при законном задержании может требоваться назвать настоящее полное имя. Кроме этого законного требования (или бумажных прав за рулём), я храню молчание и отказываюсь от обыска.',
      },
      ht: {
        headline: 'SI YO KENBE M LEGALMAN, M AP BAY NON M SÈLMAN. SILANS POU TOUT RÈS LA.',
        body: 'Nan eta Stop-and-Identify (tankou Arizona A.R.S. § 13-2412), yon moun ki kenbe legalman ka oblije di vrè non konplè l. Apa non lwa mande a (oswa lisans fizik lè w ap kondwi), mwen rete an silans epi m refize fouy.',
      },
    },
  },
  {
    id: 'car-checkpoint-border',
    category: 'questioning',
    scenarios: ['car'],
    badge: 'Checkpoint · Interior Border / Immigration',
    accent: 'amber',
    headline: 'INTERIOR CHECKPOINT: I INVOKE SILENCE & DO NOT CONSENT TO SEARCHES.',
    body: 'At an interior fixed immigration checkpoint (within 100 miles of a border), officers may briefly conduct immigration inspection, though you retain your 5th Amendment right to remain silent and 4th Amendment refusal of vehicle, trunk, or phone searches without probable cause or a judicial warrant.\n\nIf directed to secondary inspection, I will comply peacefully with safety instructions without physically resisting, while remaining silent and refusing search consent. (Note: Broader border-search rules apply at international ports of entry.)',
    legal: 'United States v. Martinez-Fuerte, 428 U.S. 543 (1976); United States v. Ortiz, 422 U.S. 891 (1975); United States v. Brignoni-Ponce, 422 U.S. 873 (1975).',
    i18n: {
      es: {
        headline: 'RETÉN INTERIOR: INVOQUO SILENCIO Y NO CONSIENTO REGISTROS.',
        body: 'En un retén interior fijo (dentro de 100 millas de la frontera), los agentes pueden hacer una breve inspección migratoria, pero usted conserva el silencio de la 5.ª Enmienda y el rechazo de registro de vehículo, cajuela o teléfono sin causa probable u orden judicial. Si lo envían a inspección secundaria, obedezca con calma sin resistir y mantenga silencio.',
      },
      zh: {
        headline: '内陆移民检查站：我行使沉默权且不同意搜查。',
        body: '在边境100英里内的固定内陆检查站，执法人员可作短暂身份查验，但您仍保留第五修正案沉默权及拒绝无搜查令或合理依据搜查车辆、后备箱或手机的权利。若被引导至二次检查，请和平配合安全指令勿肢体阻拦，同时保持沉默与拒绝搜查（国际入境口岸适用不同规则）。',
      },
      ar: {
        headline: 'نقطة تفتيش داخلية: أتمسك بالصمت ولا أوافق على التفتيش.',
        body: 'في نقاط التفتيش الداخلية الثابتة (ضمن 100 ميل من الحدود)، يحتفظ الركاب بحق الصمت وفق التعديل الخامس ورفض تفتيش السيارة أو الصندوق أو الهاتف دون سبب محتمل أو أمر قضائي. عند التحويل للفحص الثانوي امتثل بهدوء دون مقاومة مع حفظ الصمت ورفض التفتيش.',
      },
      fr: {
        headline: 'CONTRÔLE INTÉRIEUR : JE GARDE LE SILENCE ET REFUSE TOUTE FOUILLE.',
        body: 'À un poste fixe intérieur (dans la zone des 100 miles), vous conservez votre droit au silence (5e Amendement) et votre refus de fouille du véhicule, du coffre ou du téléphone sans motif probable ni mandat. En cas de contrôle secondaire, suivez les consignes de sécurité calmement sans consentir à la fouille.',
      },
      vi: {
        headline: 'TRẠM KIỂM SOÁT NỘI ĐỊA: TÔI GIỮ IM LẶNG VÀ KHÔNG ĐỒNG Ý KHÁM XE.',
        body: 'Tại trạm kiểm soát nhập cư cố định trong nội địa (phạm vi 100 dặm), bạn vẫn giữ quyền im lặng theo Tu chính án thứ 5 và từ chối khám xe, cốp xe hoặc điện thoại nếu thiếu trát tòa hay căn cứ hợp lý. Nếu được chuyển sang kiểm tra phụ, hãy tuân thủ bình tĩnh và giữ im lặng.',
      },
      ko: {
        headline: '내륙 검문소: 묵비권을 행사하며 수색에 동의하지 않습니다.',
        body: '국경 100마일 내 고정 내륙 검문소에서도 수정헌법 제5조 묵비권과 영장·상당이유 없는 차량·트렁크·휴대폰 수색 거부권은 유지됩니다. 2차 검색으로 안내되면 물리적 저항 없이 안전 지시에 따르며 침묵과 수색 비동의를 유지합니다.',
      },
      tl: {
        headline: 'INTERIOR CHECKPOINT: NANANAHIMIK AKO AT WALANG PAHINTULOT SA PAGHALUGHOG.',
        body: 'Sa fixed interior immigration checkpoint (sa loob ng 100 milya), taglay mo pa rin ang 5th Amendment na pananahimik at pagtanggi sa paghalughog ng sasakyan, trunk, o telepono nang walang probable cause o warrant. Sumunod nang payapa kung ipadala sa secondary inspection habang nananahimik.',
      },
      ru: {
        headline: 'ВНУТРЕННИЙ БЛОКПОСТ: Я ХРАНЮ МОЛЧАНИЕ И ЗАПРЕЩАЮ ОБЫСК.',
        body: 'На стационарном внутреннем иммиграционном КПП (в пределах 100 миль от границы) сохраняются право на молчание по 5-й поправке и отказ от обыска автомобиля, багажника и телефона без достаточных оснований или ордера. При направлении на доппроверку подчиняйтесь спокойно без согласия на обыск.',
      },
      ht: {
        headline: 'PÒS KONTWÒL ANNDAN PEYI: MWEN RETE AN SILANS EPI M REFISE FOUY.',
        body: 'Nan yon pòs kontwòl imigrasyon fiks (nan 100 mil fwontyè a), ou kenbe dwa 5yèm Amannman pou rete an silans ak refi pou fouye machin, kòf oswa telefòn san manda jij. Si yo voye w nan enspeksyon segondè, obeyi ak kalm san rezistans pandan w kenbe silans.',
      },
    },
  },
  {
    id: 'car-dui-checkpoint',
    category: 'questioning',
    scenarios: ['car'],
    badge: 'In a Car · Sobriety Checkpoint & Implied Consent',
    accent: 'amber',
    headline: 'SOBRIETY CHECKPOINT: I INVOKE SILENCE & DECLINE VOLUNTARY FIELD TESTS.',
    body: 'I am complying calmly with this brief sobriety checkpoint stop and providing my physical license, registration, and insurance.\n\nI invoke my 5th Amendment right to remain silent and politely decline voluntary roadside Field Sobriety Tests (FSTs) and pre-arrest portable breath tests. Note: If lawfully arrested for DUI, state Implied Consent laws (e.g., AZ A.R.S. § 28-1321) impose administrative license suspension for refusing an official post-arrest breath/blood test—request to speak with counsel first where state law permits.',
    legal: 'Michigan Dept. of State Police v. Sitz, 496 U.S. 444 (1990); Birchfield v. North Dakota, 579 U.S. 438 (2016); A.R.S. § 28-1321.',
    i18n: {
      es: {
        headline: 'RETÉN DE SOBRIEDAD: INVOQUO SILENCIO Y RECHAZO PRUEBAS DE CAMPO VOLUNTARIAS.',
        body: 'Cumplo con calma en este retén entregando mi licencia física, registro y seguro. Invoco silencio y declino cortésmente pruebas de sobriedad de campo voluntarias y alcoholímetro preliminar previo al arresto. Nota: tras un arresto legal por DUI, las leyes de Consentimiento Implícito (ej. AZ A.R.S. § 28-1321) suspenden la licencia por rechazar la prueba química oficial posterior al arresto; pida consultar a un abogado si la ley estatal lo permite.',
      },
      zh: {
        headline: '酒驾检查站：我保持沉默并谢绝自愿现场清醒测试。',
        body: '我冷静配合此次短暂酒驾检查站拦停，出示实体驾照、登记证与保险。我行使沉默权，并礼貌谢绝自愿路边清醒测试 (FST) 及逮捕前便携呼气初筛。注意：若依法因 DUI 被捕，各州默示同意法（如 AZ A.R.S. § 28-1321）对拒绝逮捕后正式化学检测会吊销驾照——在州法允许时请求先联系律师。',
      },
      ar: {
        headline: 'نقطة تفتيش للكحول: ألتزم الصمت وأرفض اختبارات الميدان الطوعية.',
        body: 'أمتثل بهدوء في نقطة التفتيش وأقدم الرخصة الفعلية والتسجيل والتأمين. ألتزم الصمت وأرفض بأدب اختبارات التوازن الميدانية الطوعية وفحص التنفس الأولي قبل الاعتقال. ملاحظة: بعد الاعتقال القانوني، تفرض قوانين الموافقة الضمنية (مثل AZ A.R.S. § 28-1321) تعليق الرخصة عند رفض الفحص الرسمي؛ اطلب محاميًا أولًا متى سمح القانون.',
      },
      fr: {
        headline: 'CONTRÔLE D’ALCOOLÉMIE : SILENCE ET REFUS DES TESTS ROUTIERS VOLONTAIRES.',
        body: 'Je coopère calmement en présentant permis physique, carte grise et assurance. J’invoque le silence et décline poliment les tests de sobriété routiers volontaires avant arrestation. Remarque : après une arrestation légale pour conduite sous influence, le refus du test chimique officiel (ex. AZ A.R.S. § 28-1321) entraîne une suspension administrative du permis ; demandez un avocat si permis.',
      },
      vi: {
        headline: 'TRẠM KIỂM TRA NỒNG ĐỘ CỒN: GIỮ IM LẶNG & TỪ CHỐI BÀI TEST TỰ NGUYỆN.',
        body: 'Tôi bình tĩnh xuất trình bằng lái cứng, đăng ký và bảo hiểm. Tôi thực hiện quyền im lặng và lịch sự từ chối các bài kiểm tra tỉnh táo ngoài đường (FST) tự nguyện trước khi bị bắt. Lưu ý: nếu bị bắt hợp pháp vì DUI, luật Đồng Ý Mặc Nhiên (vd AZ A.R.S. § 28-1321) sẽ treo bằng nếu từ chối xét nghiệm chính thức sau bắt giữ; hãy xin hỏi luật sư trước nếu luật bang cho phép.',
      },
      ko: {
        headline: '음주 단속 검문소: 묵비권을 행사하며 자발적 현장 검사를 거부합니다.',
        body: '단속 정지에 침착히 응해 실물 면허증, 등록증, 보험을 제시합니다. 묵비권을 행사하며 체포 전 자발적 현장 균형 검사(FST)와 예비 음주 측정을 정중히 사양합니다. 참고: 적법한 DUI 체포 후에는 묵시적 동의법(예: AZ A.R.S. § 28-1321)에 따라 공식 화학 검사 거부 시 면허가 정지될 수 있으니 주법이 허용하면 먼저 변호인 상담을 요청하세요.',
      },
      tl: {
        headline: 'SOBRIETY CHECKPOINT: NANANAHIMIK AT TUMATANGGI SA VOLUNTARY FIELD TESTS.',
        body: 'Mahinahon akong sumusunod at nagbibigay ng pisikal na lisensya, rehistro, at insurance. Nananahimik ako at magalang na tinatanggihan ang boluntaryong Field Sobriety Tests at pre-arrest breath test. Paalala: kung legal na maaresto sa DUI, may parusang suspensyon ng lisensya sa Implied Consent law (hal. AZ A.R.S. § 28-1321) kung tatanggihan ang opisyal na post-arrest test.',
      },
      ru: {
        headline: 'ПРОВЕРКА ТРЕЗВОСТИ: ХРАНЮ МОЛЧАНИЕ И ОТКАЗЫВАЮСЬ ОТ ДОБРОВОЛЬНЫХ ТЕСТОВ.',
        body: 'Я спокойно предъявляю физические права, регистрацию и страховку. Храню молчание и вежливо отказываюсь от добровольных полевых тестов (FST) и предварительного алкотестера до ареста. Примечание: при законном аресте за DUI отказ от официального химического теста по закону о подразумеваемом согласии (напр. AZ A.R.S. § 28-1321) ведёт к лишению прав; попросите связаться с адвокатом.',
      },
      ht: {
        headline: 'PÒS KONTWÒL SOBRIYETE: SILANS EPI M REFISE TÈS VOLONTÈ NAN LARI.',
        body: 'Mwen obeyi ak kalm epi m bay lisans fizik, anrejistreman ak asirans. Mwen rete an silans epi m refize avèk respè tès ekilib volontè (FST) anvan arestasyon. Nòt: si yo arete w legalman pou DUI, lwa Konsantman Enplisit (egz. AZ A.R.S. § 28-1321) ka sispann lisans ou si w refize tès ofisyèl la; mande pale ak avoka si lwa pèmèt.',
      },
    },
  },
  {
    id: 'minor-youth-stop',
    category: 'questioning',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: 'Minor / Youth · Request Parent & Counsel',
    accent: 'red',
    headline: 'I AM A MINOR (UNDER 18). I INVOKE SILENCE AND REQUEST MY PARENT & AN ATTORNEY.',
    body: 'I am under 18 years old. I am invoking my 5th Amendment right to remain silent and will not answer investigative questions or sign any statements or waivers without my parent/legal guardian and a defense attorney present.\n\nPlease notify my parent or legal guardian immediately. (Several states require attorney consultation before a juvenile may waive Miranda rights.)',
    legal: 'J.D.B. v. North Carolina, 564 U.S. 261 (2011); In re Gault, 387 U.S. 1 (1967); U.S. Const. Amends. V & VI.',
    i18n: {
      es: {
        headline: 'SOY MENOR DE EDAD (MENOR DE 18). INVOQUO SILENCIO Y PIDO A MIS PADRES Y UN ABOGADO.',
        body: 'Tengo menos de 18 años. Invoco mi derecho a guardar silencio y no responderé preguntas ni firmaré declaraciones o renuncias sin la presencia de mi padre/madre o tutor legal y un abogado defensor. Notifiquen a mi tutor de inmediato.',
      },
      zh: {
        headline: '我是未成年人（未满18岁）。我保持沉默并要求通知父母与律师。',
        body: '我未满18岁。我行使第五修正案沉默权，在父母/法定监护人及辩护律师到场之前，不会回答调查问题或签署任何陈述书或放弃权利文件。请立即通知我的父母或监护人。',
      },
      ar: {
        headline: 'أنا قاصر (دون 18 عامًا). ألتزم الصمت وأطلب ولي أمري ومحاميًا.',
        body: 'عمري أقل من 18 عامًا. أتمسك بحقي في التزام الصمت ولن أجيب عن أسئلة أو أوقّع أي أقوال أو تنازلات دون حضور ولي أمري القانوني ومحامي الدفاع. يرجى إبلاغ ولي أمري فورًا.',
      },
      fr: {
        headline: 'JE SUIS MINEUR (MOINS DE 18 ANS). SILENCE — J’APPELLE MON PARENT ET UN AVOCAT.',
        body: 'J’ai moins de 18 ans. J’invoque mon droit au silence et ne répondrai à aucune question ni ne signerai aucun document sans la présence de mon parent/tuteur légal et d’un avocat de la défense. Veuillez avertir immédiatement mon responsable légal.',
      },
      vi: {
        headline: 'TÔI LÀ VỊ THÀNH NIÊN (DƯỚI 18 TUỔI). TÔI GIỮ IM LẶNG VÀ YÊU CẦU CHA MẸ & LUẬT SƯ.',
        body: 'Tôi dưới 18 tuổi. Tôi thực hiện quyền im lặng và sẽ không trả lời câu hỏi điều tra hay ký bất kỳ giấy tờ nào khi chưa có cha mẹ/người giám hộ hợp pháp và luật sư bào chữa có mặt. Xin báo ngay cho cha mẹ tôi.',
      },
      ko: {
        headline: '저는 미성년자(만 18세 미만)입니다. 묵비권을 행사하며 보호자와 변호인을 요청합니다.',
        body: '저는 만 18세 미만입니다. 수정헌법 제5조 묵비권을 행사하며, 부모/법정 후견인 및 변호인이 동석하기 전에는 어떠한 질문에도 답하거나 진술서·권리포기서에 서명하지 않겠습니다. 즉시 보호자에게 연락해 주세요.',
      },
      tl: {
        headline: 'MENOR DE EDAD AKO (WALA PANG 18). NANANAHIMIK AKO AT HUMIHINGI NG MAGULANG AT ABOGADO.',
        body: 'Wala pa akong 18 taong gulang. Ginagamit ko ang 5th Amendment na pananahimik at hindi sasagot ng mga tanong o pipirma nang wala ang aking magulang/guardian at abogado. Pakiabiso agad ang aking magulang.',
      },
      ru: {
        headline: 'Я НЕСОВЕРШЕННОЛЕТНИЙ (ДО 18 ЛЕТ). ХРАНЮ МОЛЧАНИЕ, ТРЕБУЮ РОДИТЕЛЯ И АДВОКАТА.',
        body: 'Мне нет 18 лет. Я пользуюсь 5-й поправкой о праве хранить молчание и не буду отвечать на вопросы или подписывать бумаги без присутствия родителя/опекуна и адвоката. Немедленно уведомите моих родителей.',
      },
      ht: {
        headline: 'MWEN SE MINÈ (PI PITI PASE 18 AN). MWEN RETE AN SILANS EPI M MANDE PARAN AK AVOKA.',
        body: 'Mwen gen mwens pase 18 an. Mwen egzèse 5yèm Amannman pou rete an silans epi m pap reponn kesyon ni siyen okenn deklarasyon san paran/responsab legal mwen ak yon avoka defans la. Tanpri avèti paran mwen imedyatman.',
      },
    },
  },
  {
    id: 'ada-sensory-neurodivergent',
    category: 'questioning',
    scenarios: ['ada', 'car', 'street', 'home', 'work'],
    badge: 'ADA · Sensory / Neurodivergent / Speech Notice',
    accent: 'blue',
    headline: 'I HAVE A SENSORY / COMMUNICATION DISABILITY. PLEASE LOWER LIGHTS & VOICE.',
    body: 'I am calm, unarmed, and cooperating peacefully. I have a neurodivergent, sensory, or speech condition (such as autism, PTSD, panic, or stuttering)—loud commands, sirens, or bright flashlights make it harder for me to process or speak.\n\nPlease do NOT interpret freezing, avoiding eye contact, or silence as hostility or impairment. I invoke my 5th Amendment right to silence and request written communication or an advocate/counsel.',
    legal: 'ADA Title II (28 C.F.R. § 35.160); Graham v. Connor, 490 U.S. 386 (1989); Rehabilitation Act § 504.',
    i18n: {
      es: {
        headline: 'TENGO UNA DISCAPACIDAD SENSORIAL / DE COMUNICACIÓN. BAJE LUCES Y VOZ.',
        body: 'Estoy calmado, desarmado y coopero pacíficamente. Tengo una condición neurodivergente, sensorial o del habla (autismo, TEPT, pánico o tartamudez); los gritos, sirenas o linternas dificultan procesar o hablar. NO interprete quedarme inmóvil o evitar contacto visual como hostilidad. Invoco silencio y pido comunicación escrita o abogado.',
      },
      zh: {
        headline: '我有感官/沟通障碍。请降低灯光亮度与说话音量。',
        body: '我保持冷静、手无寸铁并和平配合。我有神经多样性、感官或言语状况（如自闭症、PTSD、惊恐或口吃）——大声指令、警笛或强光会让我难以理解或开口。请勿将僵住、回避眼神或沉默误解为敌意或醉驾。我行使沉默权并请求书面沟通或律师协助。',
      },
      ar: {
        headline: 'لدي حالة حسية أو صعوبة في النطق والتواصل. يرجى خفض الصوت والإضاءة.',
        body: 'أنا هادئ وأعزل وأتعاون بسلام. لدي حالة عصبية أو حسية أو نطقية (مثل التوحد أو اضطراب ما بعد الصدمة أو التلعثم) — الأوامر المرتفعة والمصابيح الساطعة تصعّب عليّ الاستجابة. لا تفسّر التجمّد أو تجنب النظر كعدوانية. ألتزم الصمت وأطلب التواصل كتابيًا أو عبر محامٍ.',
      },
      fr: {
        headline: 'J’AI UN TROUBLE SENSORIEL / DE COMMUNICATION. BAISSEZ VOIX ET LUMIÈRES.',
        body: 'Je suis calme, sans arme et pacifique. J’ai un trouble neurodivergent, sensoriel ou de la parole (autisme, TSPT, panique, bégaiement) — les cris ou lampes vives m’empêchent de répondre. N’interprétez pas le figement ou le silence comme de l’hostilité. Je garde le silence et demande un écrit ou un avocat.',
      },
      vi: {
        headline: 'TÔI CÓ KHÓ KHĂN VỀ CẢM GIÁC / GIAO TIẾP. XIN HẠ ÁNH SÁNG VÀ GIỌNG NÓI.',
        body: 'Tôi bình tĩnh, không có vũ khí và hợp tác ôn hòa. Tôi có tình trạng thần kinh, cảm giác hoặc ngôn ngữ (như tự kỷ, PTSD, hoảng loạn, nói lắp) — tiếng quát hay đèn pin chói khiến tôi khó xử lý. Xin đừng hiểu lầm việc đứng yên hay tránh nhìn mắt là chống đối. Tôi giữ im lặng và xin giao tiếp bằng chữ viết hoặc luật sư.',
      },
      ko: {
        headline: '감각·의사소통 장애가 있습니다. 불빛과 목소리를 낮춰주세요.',
        body: '저는 침착하고 비무장 상태이며 평화롭게 협조하고 있습니다. 자폐·PTSD·공황·말더듬 등 신경다양성·감각·언어 특성을 가지고 있어 큰 소리나 밝은 손전등이 인지 및 발화를 어렵게 합니다. 멈춤이나 시선 회피를 적대감으로 오해하지 마세요. 묵비권을 행사하며 필담이나 변호인을 요청합니다.',
      },
      tl: {
        headline: 'MAY SENSORY / COMMUNICATION CONDITION AKO. PAKIHINAAN ANG BOSES AT ILAW.',
        body: 'Kalmado ako, walang armas, at mapayapang nakikipagtulungan. Mayroon akong kondisyong neurodivergent, sensory, o pananalita (tulad ng autism, PTSD, o panic)—nahihirapan ako sa malalakas na sigaw o nakakasilaw na ilaw. Huwag ituring na paglaban ang pagtigil o hindi pagtingin sa mata. Humihingi ako ng nakasulat na pakikipag-usap o abogado.',
      },
      ru: {
        headline: 'У МЕНЯ СЕНСОРНЫЕ / РЕЧЕВЫЕ ОСОБЕННОСТИ. УМЕНЬШИТЕ СВЕТ И ГОЛОС.',
        body: 'Я спокоен, безоружен и веду себя мирно. У меня нейроотличие, сенсорная чувствительность или нарушение речи (аутизм, ПТСР, заикание) — громкие команды и яркий фонарь мешают мне говорить и воспринимать речь. Не принимайте ступор или отведение взгляда за враждебность. Прошу письменного общения или адвоката.',
      },
      ht: {
        headline: 'MWEN GEN YON KONDISYON SANSORYÈL / KOMINIKASYON. TANPRI BESE VWA AK LIMYÈ.',
        body: 'Mwen kalm, san zam, epi m ap kolabore ak lapè. Mwen gen yon kondisyon nerodivèjan, sansoryèl, oswa lapawòl (tankou otis, PTSD, panik) — gwo vwa ak flach klere rann li difisil pou m pale. Tanpri pa pran figi bloke oswa evite gade nan je pou ostilite. Mwen rete an silans epi m mande kominikasyon ekri oswa avoka.',
      },
    },
  },
  {
    id: 'home-doorstep-questioning',
    category: 'questioning',
    scenarios: ['home'],
    badge: 'At Home · Doorstep Warrant Rule',
    accent: 'red',
    headline: 'AT MY HOME: KEEP DOOR CLOSED. SLIDE ANY JUDICIAL WARRANT UNDER DOOR.',
    body: 'I am exercising my 4th Amendment sanctity of the home and choosing not to open my door.\n\nUnless you have a judicial warrant signed by a judge or magistrate naming my exact address (note: an arrest warrant alone does not authorize entry into a third party’s home without a search warrant), I do not consent to entry. If officers claim emergency/exigent entry, probation/parole terms, or force entry anyway, I will not physically resist while placing my non-consent on record. I invoke silence and require counsel.',
    legal: 'Payton v. New York, 445 U.S. 573 (1980); Steagald v. United States, 451 U.S. 204 (1981); Lange v. California, 594 U.S. 295 (2021).',
    i18n: {
      es: {
        headline: 'EN MI HOGAR: MANTENGA LA PUERTA CERRADA. DESLICE LA ORDEN JUDICIAL.',
        body: 'Ejerzo mi derecho de la 4.ª Enmienda a no abrir la puerta. Sin una orden judicial firmada por un juez con mi dirección exacta (una orden de arresto no autoriza entrar a la casa de un tercero sin orden de registro), no autorizo la entrada. Si entran a la fuerza alegando emergencia o libertad condicional, no resistiré físicamente mientras dejo constancia de mi no consentimiento.',
      },
      zh: {
        headline: '在家门口：保持关门。请将法官签署的搜查令从门缝塞入。',
        body: '我行使第四修正案住宅隐私权，不开门。除非您持有法官签署并写明我准确地址的司法令状（注意：逮捕令通常无权无搜查令进入第三方住宅），否则我不同意进入。若执法人员声称紧急情况、假释条款或强行破门，我不会肢体反抗，同时保留不同意记录并要求律师。',
      },
      ar: {
        headline: 'في منزلي: أُبقي الباب مغلقًا. مرّروا أي أمر قضائي من تحت الباب.',
        body: 'أمارس حرمة المنزل وفق التعديل الرابع ولا أفتح الباب. ما لم يكن لديكم أمر قضائي موقّع من قاضٍ يحمل عنواني الدقيق (أمر القبض لا يخول دخول منزل طرف ثالث دون أمر تفتيش)، لا أوافق على الدخول. إذا اقتحم الضباط بدعوى الطوارئ، فلن أقاوم جسديًا مع تسجيل عدم موافقتي.',
      },
      fr: {
        headline: 'À DOMICILE : PORTE FERMÉE. GLISSEZ TOUT MANDAT JUDICIAIRE DESSOUS.',
        body: 'J’exerce la protection de mon domicile (4e Amendement) et n’ouvre pas la porte. Sans mandat signé par un juge portant mon adresse exacte (un mandat d’arrêt ne permet pas d’entrer chez un tiers sans mandat de perquisition), je refuse l’entrée. Si les agents forcent la porte, je ne résisterai pas physiquement tout en actant mon refus.',
      },
      vi: {
        headline: 'TẠI NHÀ: GIỮ CỬA ĐÓNG. LUỒN TRÁT TÒA QUA KHE CỬA.',
        body: 'Tôi thực hiện quyền bất khả xâm phạm chỗ ở theo Tu chính án thứ 4 và không mở cửa. Nếu không có trát do thẩm phán ký ghi đúng địa chỉ (trát bắt không cho phép vào nhà bên thứ ba nếu thiếu trát khám xét), tôi không đồng ý cho vào. Nếu họ phá cửa vì lý do khẩn cấp, tôi không chống cự vật lý nhưng giữ nguyên tuyên bố không đồng ý.',
      },
      ko: {
        headline: '자택 현관: 문을 닫아두고 법원 영장을 문틈으로 넣어주세요.',
        body: '수정헌법 제4조에 따라 문을 열지 않습니다. 판사가 서명하고 정확한 주소가 적힌 사법 영장이 없는 한(체포 영장만으로는 제3자 주택에 수색 영장 없이 들어갈 수 없음) 출입에 동의하지 않습니다. 긴급 상황 등을 주장하며 강제 진입해도 물리적 저항 없이 비동의를 기록합니다.',
      },
      tl: {
        headline: 'SA BAHAY: PANATILIHING SARADO ANG PINTO. IPASOK ANG JUDICIAL WARRANT.',
        body: 'Ginagamit ko ang karapatan sa 4th Amendment na huwag buksan ang pinto. Kung walang judicial warrant na pirmado ng hukom na may eksaktong address ko (hindi sapat ang arrest warrant sa bahay ng ibang tao), hindi ako pumapayag sa pagpasok. Kung pilitin nilang pumasok, hindi ako lalaban nang pisikal habang itinatala ang pagtutol.',
      },
      ru: {
        headline: 'ДОМА: ДВЕРЬ ЗАКРЫТА. ПРОСУНЬТЕ СУДЕБНЫЙ ОРДЕР ПОД ДВЕРЬ.',
        body: 'Я пользуюсь неприкосновенностью жилища по 4-й поправке и не открываю дверь. Без судебного ордера за подписью судьи с моим точным адресом (ордер на арест сам по себе не даёт права входить в дом третьего лица без ордера на обыск) я не разрешаю вход. При силовом входе не сопротивляюсь физически, фиксируя несогласие.',
      },
      ht: {
        headline: 'LAKAY MWEN: KENBE PÒT LA FÈMEN. GLISE MANDA JIDISYÈ A ANBA PÒT LA.',
        body: 'Mwen egzèse pwoteksyon kay mwen (4yèm Amannman) epi m pa louvri pòt la. San yon manda jij siyen ak adrès egzak mwen (yon manda arestasyon sèlman pa pèmèt antre kay yon lòt moun san manda fouy), mwen pa dakò pou antre. Si yo fòse antre, mwen pap reziste fizikman pandan m kenbe refi mwen.',
      },
    },
  },
  {
    id: 'work-private-area-rule',
    category: 'questioning',
    scenarios: ['work'],
    badge: 'At Work · Private Workspace Boundary',
    accent: 'amber',
    headline: 'AT WORK: NON-PUBLIC AREAS REQUIRE A WARRANT OR EMPLOYER CONSENT.',
    body: 'While police may enter areas open to the general public, non-public employee workspaces generally require a judge-signed judicial warrant or authorized employer/management consent.\n\nNote: An employer or manager may consent to entry into company-controlled spaces, but your personal locked bag and cell phone remain private under the 4th Amendment. Private property owners may also prohibit filming or ask visitors to leave. I invoke silence and do not consent to searches of my personal belongings or device.',
    legal: "Marshall v. Barlow's, Inc., 436 U.S. 307 (1978); O'Connor v. Ortega, 480 U.S. 709 (1987); U.S. Const. Amends. IV & V.",
    i18n: {
      es: {
        headline: 'EN EL TRABAJO: ÁREAS PRIVADAS REQUIEREN ORDEN JUDICIAL O PERMISO DEL EMPLEADOR.',
        body: 'Aunque la policía puede entrar a áreas abiertas al público, las zonas privadas de empleados requieren orden judicial o permiso de la gerencia. Nota: su empleador puede autorizar acceso a espacios de la empresa, pero su bolso cerrado y celular siguen protegidos por la 4.ª Enmienda. Invoco silencio y no consiento revisar mis pertenencias.',
      },
      zh: {
        headline: '工作场所：非公开区域需司法令状或雇主同意。',
        body: '警方可进入对公众开放的区域，但非公开员工工作区通常需要法官签署的令状或授权管理层同意。注意：雇主可同意警方进入公司空间，但您的私人锁包和手机仍受第四修正案保护；私有场所也可限制拍摄。我保持沉默且不同意搜查个人物品。',
      },
      ar: {
        headline: 'في العمل: المناطق الخاصة تتطلب أمرًا قضائيًا أو موافقة الإدارة.',
        body: 'يمكن للشرطة دخول المناطق المفتوحة للعامة، أما مناطق الموظفين غير العامة فتتطلب أمرًا قضائيًا أو موافقة مخوّلة من الإدارة. قد يوافق صاحب العمل على دخول مساحة الشركة، لكن حقيبتك الخاصة وهاتفك يظلان محميين بالتعديل الرابع. ألتزم الصمت ولا أوافق على تفتيش أغراضي الشخصية.',
      },
      fr: {
        headline: 'AU TRAVAIL : LES ZONES PRIVÉES EXIGENT UN MANDAT OU L’ACCORD DE L’EMPLOYEUR.',
        body: 'Les espaces réservés au personnel exigent un mandat judiciaire ou le consentement de la direction. Votre employeur peut autoriser l’accès aux locaux de l’entreprise, mais votre sac personnel et téléphone restent protégés par le 4e Amendement. Je garde le silence et refuse la fouille de mes effets personnels.',
      },
      vi: {
        headline: 'TẠI NƠI LÀM VIỆC: KHU VỰC RIÊNG CẦN TRÁT TÒA HOẶC CHỦ SỞ HỮU ĐỒNG Ý.',
        body: 'Khu vực nhân viên không công khai thường cần trát tòa hoặc sự đồng ý của quản lý. Lưu ý: chủ doanh nghiệp có thể cho phép vào không gian công ty, nhưng túi riêng và điện thoại của bạn vẫn được Tu chính án thứ 4 bảo vệ. Tôi giữ im lặng và không đồng ý khám đồ cá nhân.',
      },
      ko: {
        headline: '직장: 비공개 구역은 법원 영장 또는 고용주 동의가 필요합니다.',
        body: '일반 공개 구역 외 직원 전용 공간은 판사 영장이나 권한 있는 관리자의 동의가 필요합니다. 고용주가 회사 공간 출입에 동의하더라도 개인 잠긴 가방과 휴대폰은 수정헌법 제4조로 보호됩니다. 저는 묵비권을 행사하며 개인 소지품 수색에 동의하지 않습니다.',
      },
      tl: {
        headline: 'SA TRABAHO: KAILANGAN NG WARRANT O PAHINTULOT NG EMPLOYER SA PRIBADONG LUGAR.',
        body: 'Ang mga non-public employee area ay nangangailangan ng judicial warrant o pahintulot ng pamunuan. Kahit pumayag ang employer sa lugar ng kumpanya, nananatiling pribado sa 4th Amendment ang iyong personal na bag at telepono. Nananahimik ako at tumatanggi sa paghalughog ng gamit ko.',
      },
      ru: {
        headline: 'НА РАБОТЕ: СЛУЖЕБНЫЕ ЗОНЫ ТРЕБУЮТ ОРДЕРА ИЛИ СОГЛАСИЯ РАБОТОДАТЕЛЯ.',
        body: 'Непубличные рабочие зоны требуют судебного ордера или согласия уполномоченного руководства. Работодатель может разрешить вход в помещения компании, но ваша личная сумка и телефон защищены 4-й поправкой. Я храню молчание и запрещаю обыск личных вещей.',
      },
      ht: {
        headline: 'NAN TRAVAY: ZÒN PRIVE YO MANDE MANDA OSWA KONSANTMAN PATWON.',
        body: 'Espas anplwaye ki pa ouvè pou piblik mande manda jij oswa pèmisyon direksyon. Menm si patwon an dakò pou espas konpayi a, sak pèsonèl ou ak telefòn ou rete prive anba 4yèm Amannman. Mwen rete an silans epi m refize fouye zafè pèsonèl mwen.',
      },
    },
  },
  {
    id: 'detained-invoke-counsel',
    category: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: 'Detained · Demand Counsel Now',
    accent: 'red',
    headline: 'I AM DETAINED. I INVOKE SILENCE AND DEMAND AN ATTORNEY.',
    body: 'I unambiguously invoke my 5th Amendment right to remain silent and my 6th Amendment right to counsel.\n\nI will not answer any questions, sign waivers, or engage in substantive discussions until my attorney and any needed qualified interpreter are present. After displaying this notice, I will stop talking to preserve my invocation.',
    legal: 'Miranda v. Arizona, 384 U.S. 436; Edwards v. Arizona, 451 U.S. 477; Berghuis v. Thompkins, 560 U.S. 370.',
    i18n: {
      es: {
        headline: 'ESTOY DETENIDO. INVOQUO SILENCIO Y EXIJO UN ABOGADO.',
        body: 'Invoco de manera inequívoca mi derecho de la 5.ª Enmienda a guardar silencio y de la 6.ª Enmienda a un abogado. No responderé preguntas ni firmaré renuncias hasta que estén presentes mi abogado y un intérprete calificado si es necesario. Después de mostrar este aviso, dejaré de hablar por completo.',
      },
      zh: {
        headline: '我已被拘留。我行使沉默权并要求律师到场。',
        body: '我明确行使第五修正案沉默权及第六修正案聘请律师的权利。在我的律师及必要的合格口译员到场之前，我不会回答任何问题、签署放弃书或进行实质交谈。展示此声明后我将完全停止说话以保护权利。',
      },
      ar: {
        headline: 'أنا محتجز. أتمسك بالصمت وأطلب محاميًا فورًا.',
        body: 'أتمسك بشكل قاطع بحقي في التزام الصمت وحقي في توكيل محامٍ. لن أجيب عن أي أسئلة أو أوقّع أي تنازلات حتى يحضر محاميّ ومترجم مؤهل عند الحاجة. بعد عرض هذا الإشعار سأتوقف عن الكلام تمامًا.',
      },
      fr: {
        headline: 'JE SUIS DÉTENU. J’INVOQUE LE SILENCE ET EXIGE UN AVOCAT.',
        body: 'J’invoque sans ambiguïté mon droit au silence (5e Amendement) et à un avocat (6e Amendement). Je ne répondrai à aucune question ni ne signerai aucune renonciation sans mon avocat et un interprète qualifié si besoin. Après cet avis, je cesse totalement de parler.',
      },
      vi: {
        headline: 'TÔI BỊ TẠM GIỮ. TÔI GIỮ IM LẶNG VÀ YÊU CẦU LUẬT SƯ.',
        body: 'Tôi khẳng định rõ ràng quyền im lặng theo Tu chính án thứ 5 và quyền có luật sư theo Tu chính án thứ 6. Tôi sẽ không trả lời câu hỏi hay ký giấy từ bỏ quyền cho đến khi có luật sư và thông dịch viên đủ chuẩn. Sau thông báo này, tôi sẽ ngừng nói hoàn toàn.',
      },
      ko: {
        headline: '구금 상태입니다. 묵비권을 행사하며 변호사를 요구합니다.',
        body: '수정헌법 제5조 묵비권과 제6조 변호인 조력권을 명백히 행사합니다. 변호인과 필요 시 공인 통역사가 입회할 때까지 질문에 답하거나 권리 포기에 서명하지 않겠습니다. 이 안내를 보인 후 완전히 말을 멈추겠습니다.',
      },
      tl: {
        headline: 'AKO AY NAKADETINE. NANANAHIMIK AKO AT HUMIHINGI NG ABOGADO.',
        body: 'Malinaw kong ginagamit ang 5th Amendment na pananahimik at 6th Amendment na karapatan sa abogado. Hindi ako sasagot ng tanong o pipirma ng waiver hanggang dumating ang abogado at interpreter kung kailangan. Pagkatapos nito, hihinto na akong magsalita.',
      },
      ru: {
        headline: 'Я ЗАДЕРЖАН. ХРАНЮ МОЛЧАНИЕ И ТРЕБУЮ АДВОКАТА.',
        body: 'Я однозначно заявляю о праве хранить молчание по 5-й поправке и праве на адвоката по 6-й поправке. Я не буду отвечать на вопросы и подписывать отказы до прибытия адвоката и при необходимости переводчика. После показа этого уведомления я полностью прекращаю разговор.',
      },
      ht: {
        headline: 'YO DETNI MWEN. MWEN RETE AN SILANS EPI M MANDE YON AVOKA.',
        body: 'Mwen deklare klèman dwa 5yèm Amannman pou rete an silans ak dwa 6yèm Amannman pou yon avoka. Mwen pap reponn kesyon ni siyen renonse jiskaske avoka mwen ak yon entèprèt kalifye la. Apre avi sa a, mwen sispann pale nèt.',
      },
    },
  },
  {
    id: 'detained-no-waivers',
    category: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: 'Detained · No Signatures or Waivers',
    accent: 'red',
    headline: 'I DO NOT WAIVE ANY RIGHTS AND WILL NOT SIGN DOCUMENTS WITHOUT COUNSEL.',
    body: 'I am preserving all constitutional and statutory defenses for court.\n\nI will NOT sign any Miranda waiver, consent-to-search form, statement, voluntary departure, or stipulation until my defense attorney has reviewed it and, if needed, a qualified interpreter has provided a complete translation.',
    legal: 'U.S. Const. Amends. V & VI; Moran v. Burbine, 475 U.S. 412.',
    i18n: {
      es: {
        headline: 'NO RENUNCIO A MIS DERECHOS NI FIRMARÉ DOCUMENTOS SIN ABOGADO.',
        body: 'No firmaré renuncias Miranda, consentimientos de registro, declaraciones, salida voluntaria ni formularios hasta que mi abogado los revise y cuente con un intérprete calificado si es necesario.',
      },
      zh: {
        headline: '我不放弃任何权利，没有律师在场不会签署任何文件。',
        body: '在我的辩护律师审阅且（如有需要）合格翻译提供完整翻译之前，我不会签署任何米兰达权利放弃书、搜查同意书、自愿离境书或陈述书。',
      },
      ar: {
        headline: 'لا أتنازل عن حقوقي ولن أوقّع أي مستند دون محامٍ.',
        body: 'لن أوقّع على أي تنازل عن حقوق ميراندا أو إقرار أو مغادرة طوعية أو موافقة تفتيش قبل مراجعة محامي الدفاع وتوفير مترجم مؤهل عند الحاجة.',
      },
      fr: {
        headline: 'JE NE RENONCE À AUCUN DROIT ET NE SIGNERAI RIEN SANS AVOCAT.',
        body: 'Je ne signerai aucune renonciation Miranda, autorisation de fouille, déclaration ou départ volontaire avant examen par mon avocat et traduction complète si nécessaire.',
      },
      vi: {
        headline: 'TÔI KHÔNG TỪ BỎ QUYỀN VÀ SẼ KHÔNG KÝ GIẤY TỜ KHI CHƯA CÓ LUẬT SƯ.',
        body: 'Tôi sẽ KHÔNG ký bất kỳ giấy từ bỏ quyền Miranda, đồng ý khám xét, bản khai hay tự nguyện rời đi nào trước khi luật sư xem xét và có bản dịch đầy đủ nếu cần.',
      },
      ko: {
        headline: '어떠한 권리도 포기하지 않으며 변호사 없이 서류에 서명하지 않습니다.',
        body: '변호인이 검토하고 필요 시 공인 통역사가 완전히 번역하기 전에는 미란다 권리 포기서, 수색 동의서, 진술서, 자진 출국서 등 어떤 문서에도 서명하지 않겠습니다.',
      },
      tl: {
        headline: 'HINDI AKO NAGPAPARAYA NG KARAPATAN AT HINDI PIPIRMA NANG WALANG ABOGADO.',
        body: 'HINDI ako pipirma sa Miranda waiver, consent-to-search, salaysay, o voluntary departure hanggang masuri ito ng abogado ko at maisalin nang buo kung kailangan.',
      },
      ru: {
        headline: 'Я НЕ ОТКАЗЫВАЮСЬ ОТ ПРАВ И НИЧЕГО НЕ ПОДПИШУ БЕЗ АДВОКАТА.',
        body: 'Я НЕ подпишу отказ от прав Миранды, согласие на обыск, показания или добровольный выезд без проверки моим адвокатом и полного перевода при необходимости.',
      },
      ht: {
        headline: 'MWEN PA RENONSE OKENN DWA EPI M PAP SIYEN PAPYE SAN AVOKA.',
        body: 'Mwen PAP siyen okenn renonse Miranda, konsantman fouy, deklarasyon, oswa depa volontè jiskaske avoka mwen revize l epi yon entèprèt tradui l nèt si sa nesesè.',
      },
    },
  },
  {
    id: 'detained-interpreter-record',
    category: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: 'Detained · Interpreter & Trial Record',
    accent: 'blue',
    headline: 'I MAY REQUIRE AN INTERPRETER & ATTORNEY BEFORE ANY DISCUSSION.',
    body: 'I am choosing to remain silent under the 5th Amendment and will not participate in substantive discussions without an attorney and a qualified interpreter if needed.\n\nFor the defense trial record, please cease questioning immediately and note my request for counsel and qualified language or accessibility accommodation.',
    legal: 'U.S. Const. Amends. V–VI; ADA Title II (28 C.F.R. § 35.160); 28 U.S.C. § 1827.',
    i18n: {
      es: {
        headline: 'PUEDO REQUERIR UN INTÉRPRETE Y ABOGADO ANTES DE CUALQUIER CONVERSACIÓN.',
        body: 'Elijo guardar silencio bajo la 5.ª Enmienda y no participaré en conversaciones sustantivas sin un abogado y un intérprete calificado si es necesario. Para el registro del juicio, detengan el interrogatorio y registren mi solicitud de abogado y adaptación lingüística o de accesibilidad.',
      },
      zh: {
        headline: '任何对话前我可能需要合格口译员与律师。',
        body: '我依据第五修正案保持沉默，在没有律师和必要合格口译员的情况下不参与任何实质性对话。为保留庭审记录，请立即停止询问并记录我对律师及语言或无障碍协助的请求。',
      },
      ar: {
        headline: 'قد أحتاج إلى مترجم مؤهل ومحامٍ قبل أي نقاش.',
        body: 'أختار الصمت بموجب التعديل الخامس ولن أشارك في نقاشات جوهرية دون محامٍ ومترجم مؤهل عند الحاجة. لسجل المحاكمة، يرجى وقف الاستجواب فورًا وتدوين طلبي للمحامي وتسهيلات اللغة أو الإعاقة.',
      },
      fr: {
        headline: 'JE PEUX AVOIR BESOIN D’UN INTERPRÈTE ET D’UN AVOCAT AVANT TOUT ÉCHANGE.',
        body: 'Je choisis le silence (5e Amendement) et ne participerai à aucune discussion de fond sans avocat et interprète qualifié si besoin. Pour le dossier judiciaire, cessez immédiatement l’interrogatoire et notez ma demande.',
      },
      vi: {
        headline: 'TÔI CÓ THỂ CẦN THÔNG DỊCH VIÊN & LUẬT SƯ TRƯỚC MỌI TRAO ĐỔI.',
        body: 'Tôi chọn giữ im lặng theo Tu chính án thứ 5 và không tham gia trao đổi nội dung nếu thiếu luật sư và thông dịch viên đủ chuẩn. Để ghi vào hồ sơ tòa án, xin ngừng thẩm vấn ngay và ghi nhận yêu cầu hỗ trợ ngôn ngữ/tiếp cận của tôi.',
      },
      ko: {
        headline: '어떠한 대화 전에도 통역사와 변호인이 필요할 수 있습니다.',
        body: '수정헌법 제5조에 따라 묵비권을 선택하며, 변호사와 필요 시 공인 통역사 없이 실질적인 논의에 응하지 않겠습니다. 재판 기록을 위해 심문을 즉시 중단하고 변호인 및 언어·접근성 지원 요청을 기록해 주세요.',
      },
      tl: {
        headline: 'MAAARI AKONG MANGAILANGAN NG INTERPRETER AT ABOGADO BAGO MAGSALITA.',
        body: 'Pinipili kong manahimik sa ilalim ng 5th Amendment at hindi makikilahok sa pag-uusap nang walang abogado at kwalipikadong interpreter kung kailangan. Itigil ang pagtatanong at itala para sa rekord ng korte ang aking kahilingan.',
      },
      ru: {
        headline: 'ДО ЛЮБЫХ ОБСУЖДЕНИЙ МНЕ МОГУТ ПОТРЕБОВАТЬСЯ ПЕРЕВОДЧИК И АДВОКАТ.',
        body: 'Я храню молчание по 5-й поправке и не буду участвовать в беседах по существу без адвоката и при необходимости квалифицированного переводчика. Для протокола защиты прошу немедленно прекратить допрос и зафиксировать мой запрос.',
      },
      ht: {
        headline: 'MWEN KA BEZWEN YON ENTÈPRÈT AK AVOKA ANVAN NENPÒT DISKISYON.',
        body: 'Mwen chwazi rete an silans dapre 5yèm Amannman epi m pap patisipe nan diskisyon san yon avoka ak yon entèprèt kalifye si sa nesesè. Pou dosye tribinal la, sispann kesyonman an imedyatman epi note demand mwen an.',
      },
    },
  },
  {
    id: 'detained-phone-passcode',
    category: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    badge: 'Detained · Phone, Passcode & Biometrics',
    accent: 'amber',
    headline: 'I DO NOT CONSENT TO UNLOCKING OR SEARCHING MY PHONE.',
    body: 'If detained or arrested, I assert my 4th and 5th Amendment protections over my phone, memorized passcode, and digital accounts.\n\nI do not consent to any warrantless search, forensic extraction, or compelled unlock. (Tip: Disable FaceID/fingerprint unlock in favor of a strong memorized passcode before high-risk situations—courts grant stronger 5th Amendment protection to memorized passcodes than to biometrics.)',
    legal: 'Riley v. California, 573 U.S. 373 (2014); Carpenter v. United States, 585 U.S. 296 (2018).',
    i18n: {
      es: {
        headline: 'NO CONSIENTO DESBLOQUEAR NI REGISTRAR MI TELÉFONO.',
        body: 'Si estoy detenido o arrestado, ejerzo la 4.ª y 5.ª Enmienda sobre mi teléfono, código memorizado y cuentas digitales. No consiento registros sin orden ni extracción forense. (Consejo: desactive FaceID/huella y use un código numérico/alfanumérico memorizado—los tribunales protegen más los códigos memorizados que la biometría).',
      },
      zh: {
        headline: '我不同意解锁或搜查我的手机。',
        body: '若被拘留或逮捕，我对手机、记忆密码及数字账户主张第四和第五修正案保护。我不同意无令状搜查、取证提取或强制解锁。（提示：高风险场合前请关闭面部/指纹解锁改用强密码——法院对记忆密码的第五修正案保护强于生物识别。）',
      },
      ar: {
        headline: 'لا أوافق على فتح قفل هاتفي أو تفتيشه.',
        body: 'عند الاحتجاز أو الاعتقال، أتمسك بحماية التعديلين الرابع والخامس لهاتفي ورمز المرور المحفوظ وحساباتي. لا أوافق على أي تفتيش دون أمر قضائي. (نصيحة: عطّل بصمة الوجه/الإصبع واستخدم رمز مرور محفوظًا لأن المحاكم تحميه بقوة أكبر).',
      },
      fr: {
        headline: 'JE NE CONSENS PAS AU DÉVERROUILLAGE NI À LA FOUILLE DE MON TÉLÉPHONE.',
        body: 'En détention, j’invoque les 4e et 5e Amendements sur mon téléphone, mon code mémorisé et mes comptes. Je refuse toute fouille sans mandat. (Conseil : désactivez FaceID/empreinte au profit d’un code mémorisé, mieux protégé par le 5e Amendement).',
      },
      vi: {
        headline: 'TÔI KHÔNG ĐỒNG Ý MỞ KHÓA HAY KHÁM XÉT ĐIỆN THOẠI.',
        body: 'Nếu bị giữ hoặc bắt, tôi bảo lưu quyền Tu chính án 4 và 5 đối với điện thoại, mật khẩu ghi nhớ và tài khoản số. Không đồng ý khám xét không có trát. (Mẹo: tắt FaceID/vân tay và dùng mật khẩu ghi nhớ vì tòa án bảo vệ mật khẩu mạnh hơn sinh trắc học).',
      },
      ko: {
        headline: '휴대폰 잠금 해제 및 수색에 동의하지 않습니다.',
        body: '구금·체포 시 휴대폰, 암기된 비밀번호, 디지털 계정에 대해 수정헌법 제4조 및 제5조 보호를 주장합니다. 영장 없는 수색이나 강제 해제를 거부합니다. (팁: 고위험 상황 전 FaceID/지문을 끄고 암기 비밀번호를 사용하세요—생체인증보다 법적 보호가 강합니다.)',
      },
      tl: {
        headline: 'HINDI AKO PUMAPAYAG NA I-UNLOCK O HALUGHUGIN ANG TELEPONO KO.',
        body: 'Kung nakadetine o inaresto, iginigiit ko ang 4th at 5th Amendment sa aking telepono at nakakabisadong passcode. Hindi ako pumapayag sa warrantless search. (Tip: I-off ang FaceID/fingerprint at gumamit ng passcode—mas protektado ng 5th Amendment ang passcode kaysa biometrics.)',
      },
      ru: {
        headline: 'Я НЕ РАЗРЕШАЮ РАЗБЛОКИРОВКУ И ОБЫСК ТЕЛЕФОНА.',
        body: 'При задержании я заявляю о защите по 4-й и 5-й поправкам для телефона, пароля в памяти и аккаунтов. Запрещаю обыск без ордера. (Совет: отключите FaceID/отпечаток и используйте запоминаемый пароль — суды защищают его сильнее биометрии.)',
      },
      ht: {
        headline: 'MWEN PA DAKÒ POU DEBLOKE NI FOUYE TELEFÒN MWEN.',
        body: 'Si yo detni m oswa arete m, mwen revandike pwoteksyon 4yèm ak 5yèm Amannman sou telefòn mwen ak kòd mwen. Mwen pa dakò pou fouye l san manda. (Konsèy: dezaktive FaceID/anprent epi sèvi ak yon kòd ou sonje—tribinal yo pwoteje l pi fò pase byometri.)',
      },
    },
  },
  {
    id: 'detained-car-impound',
    category: 'detained',
    scenarios: ['car'],
    badge: 'Detained in Car · No Consent to Vehicle Search',
    accent: 'red',
    headline: 'DETAINED FROM VEHICLE: NO CONSENT TO SEARCH OR IMPOUND INVENTORY FISHING.',
    body: 'I do not consent to any warrantless search of my vehicle, locked containers, or trunk. Please note on the record if you are claiming inventory authority or probable cause, and allow an available licensed driver or counsel to arrange custody.',
    legal: 'Arizona v. Gant, 556 U.S. 332 (2009); Florida v. Wells, 495 U.S. 1.',
    i18n: {
      es: {
        headline: 'DETENIDO EN VEHÍCULO: NO CONSIENTO REGISTRO NI INVENTARIO DE BÚSQUEDA.',
        body: 'No consiento ningún registro sin orden de mi vehículo, compartimentos cerrados o cajuela. Deje constancia si alega inventario o causa probable, y permita que un conductor con licencia presente retire el auto si es posible.',
      },
      zh: {
        headline: '车内被拘：不同意搜查车辆或借扣押清点搜检。',
        body: '我不同意无搜查令搜查我的车辆、上锁容器或后备箱。若警方主张清点权或合理依据请记录在案，并允许现场有驾照同行人员或律师安排保管车辆。',
      },
      ar: {
        headline: 'الاحتجاز من المركبة: لا موافقة على تفتيش السيارة أو جردها.',
        body: 'لا أوافق على أي تفتيش لمركبتي أو الحافظات المغلقة أو الصندوق دون أمر قضائي. يرجى تدوين أساس التفتيش في المحضر والسماح لسائق مرخص متاح بتسلّم المركبة عند الإمكان.',
      },
      fr: {
        headline: 'DÉTENU EN VOITURE : AUCUN CONSENTEMENT À LA FOUILLE OU INVENTAIRE.',
        body: 'Je ne consens à aucune fouille sans mandat de mon véhicule, coffre ou contenants verrouillés. Veuillez consigner tout motif invoqué et permettre à un conducteur titulaire du permis de récupérer le véhicule si possible.',
      },
      vi: {
        headline: 'BỊ GIỮ TỪ TRONG XE: KHÔNG ĐỒNG Ý KHÁM XE HAY KIỂM KÊ LỤC SOÁT.',
        body: 'Tôi không đồng ý khám xét không có trát đối với xe, ngăn khóa hay cốp xe. Xin ghi nhận nếu quý vị viện dẫn kiểm kê hoặc căn cứ hợp lý, và cho phép tài xế có bằng hợp lệ nhận xe nếu có thể.',
      },
      ko: {
        headline: '차량 내 구금: 차량 수색 및 견인 압수 수색에 동의하지 않습니다.',
        body: '영장 없는 차량, 잠긴 보관함, 트렁크 수색에 동의하지 않습니다. 재고 조사나 상당 이유를 주장하는지 기록으로 남기고, 가능한 경우 동승한 면허 소지자가 차량을 인수하게 해주세요.',
      },
      tl: {
        headline: 'NAKADETINE MULA SA SASAKYAN: WALANG PAHINTULOT SA PAGHALUGHOG.',
        body: 'Hindi ako pumapayag sa warrantless search ng aking sasakyan, nakakandadong lalagyan, o trunk. Itala sa rekord kung iginigiit ang inventory o probable cause at payagang kunin ng lisensyadong kasama ang sasakyan kung maaari.',
      },
      ru: {
        headline: 'ЗАДЕРЖАНИЕ ИЗ АВТО: НЕТ СОГЛАСИЯ НА ОБЫСК И ОПИСЬ.',
        body: 'Я не разрешаю обыск автомобиля, запертых контейнеров или багажника без ордера. Зафиксируйте в протоколе заявленное основание и разрешите присутствующему водителю с правами забрать машину, если возможно.',
      },
      ht: {
        headline: 'DETNI NAN MACHIN: PA DAKÒ POU FOUYE OSWA FÈ ENVANTÈ.',
        body: 'Mwen pa dakò pou yo fouye machin mwen, bwat fèmen, oswa kòf la san manda. Tanpri note nan dosye a rezon yo bay la epi pèmèt yon chofè ki gen lisans pran machin nan si sa posib.',
      },
    },
  },
  {
    id: 'detained-home-work-entry',
    category: 'detained',
    scenarios: ['home', 'work'],
    badge: 'Detained at Home / Work · Preserve Warrant Objection',
    accent: 'red',
    headline: 'AT HOME OR WORK: I DO NOT CONSENT TO ENTRY OR SEARCH WITHOUT A WARRANT.',
    body: 'I am complying peacefully without physical interference, while clearly placing on the record that I do NOT consent to entry or search of my home or private workspace without a valid judge-signed warrant.',
    legal: 'Payton v. New York, 445 U.S. 573; Bumper v. North Carolina, 391 U.S. 543.',
    i18n: {
      es: {
        headline: 'EN CASA O TRABAJO: NO CONSIENTO ENTRADA NI REGISTRO SIN ORDEN JUDICIAL.',
        body: 'Coopero pacíficamente sin interferencia física, dejando constancia clara de que NO consiento la entrada ni registro de mi hogar o espacio privado de trabajo sin una orden válida firmada por un juez.',
      },
      zh: {
        headline: '在家或工作场所被拘：保留无令状异议。',
        body: '我和平配合且不作肢体阻拦，但明确记录在案：在没有法官签署的有效司法令状前，我不同意进入或搜查我的住所或私人工作空间。',
      },
      ar: {
        headline: 'في المنزل أو العمل: لا أوافق على الدخول أو التفتيش دون أمر قضائي.',
        body: 'أمتثل بسلام دون أي مقاومة جسدية، مع إثباتي بوضوح في المحضر أنني لا أوافق على دخول أو تفتيش منزلي أو مقر عملي الخاص دون أمر قضائي سارٍ موقّع من قاضٍ.',
      },
      fr: {
        headline: 'À DOMICILE / AU TRAVAIL : REFUS D’ENTRÉE OU DE FOUILLE SANS MANDAT.',
        body: 'J’obtempère pacifiquement sans interférence physique tout en actant formellement que je NE consens PAS à l’entrée ou à la fouille de mon domicile ou espace privé sans mandat signé par un juge.',
      },
      vi: {
        headline: 'TẠI NHÀ HOẶC NƠI LÀM VIỆC: KHÔNG ĐỒNG Ý VÀO HAY KHÁM NẾU THIẾU TRÁT.',
        body: 'Tôi chấp hành ôn hòa không cản trở vật lý, đồng thời ghi rõ vào hồ sơ rằng tôi KHÔNG đồng ý cho vào hay khám xét nhà hoặc nơi làm việc riêng nếu không có trát hợp lệ do thẩm phán ký.',
      },
      ko: {
        headline: '자택 또는 직장 구금: 영장 없는 출입 및 수색 비동의 기록.',
        body: '물리적 저항 없이 평화롭게 협조하되, 판사가 서명한 유효한 영장 없이 자택이나 비공개 작업 공간에 출입하거나 수색하는 데 동의하지 않음을 분명히 기록에 남깁니다.',
      },
      tl: {
        headline: 'SA BAHAY O TRABAHO: WALANG PAHINTULOT SA PAGPASOK NANG WALANG WARRANT.',
        body: 'Sumusunod ako nang mapayapa nang walang pisikal na paghadlang, habang malinaw na itinatala sa rekord na HINDI ako pumapayag sa pagpasok o paghalughog ng bahay o pribadong trabaho nang walang judicial warrant.',
      },
      ru: {
        headline: 'ДОМА ИЛИ НА РАБОТЕ: ФИКСИРУЮ ВОЗРАЖЕНИЕ ПРОТИВ ВХОДА БЕЗ ОРДЕРА.',
        body: 'Я подчиняюсь мирно без физического сопротивления, но чётко заявляю для протокола, что НЕ даю согласия на вход или обыск моего жилья или закрытого рабочего пространства без судебного ордера.',
      },
      ht: {
        headline: 'LAKAY OSWA NAN TRAVAY: MWEN PA DAKÒ POU ANTRE NI FOUYE SAN MANDA.',
        body: 'Mwen obeyi ak lapè san rezistans fizik, pandan m mete klèman nan dosye a ke mwen PA dakò pou antre oswa fouye lakay mwen oswa espas travay prive mwen san manda jij siyen.',
      },
    },
  },
  {
    id: 'deaf-ada-stop',
    category: 'daily',
    scenarios: ['ada', 'car', 'street', 'home', 'work'],
    badge: 'ADA Notice · Deaf / Hard of Hearing',
    accent: 'blue',
    headline: 'I AM DEAF / HARD OF HEARING AND REQUIRE WRITTEN OR ASL ACCOMMODATION.',
    body: 'I am Deaf or Hard of Hearing and communicate visually or via American Sign Language (ASL). Please do NOT interpret silence or hand movements as resistance.\n\nI am exercising my 5th Amendment right to remain silent without counsel and request a qualified ASL interpreter or separate notepad.',
    legal: 'ADA Title II (28 C.F.R. § 35.160) & Graham v. Connor, 490 U.S. 386.',
    i18n: {
      es: {
        headline: 'SOY SORDO / CON PÉRDIDA AUDITIVA Y REQUIERO COMUNICACIÓN ESCRITA O ASL.',
        body: 'Soy una persona Sorda o con hipoacusia y me comunico visualmente o mediante lengua de señas (ASL). NO interprete el silencio o las señas como resistencia. Ejerzo mi derecho a guardar silencio sin abogado y solicito un intérprete calificado de ASL o libreta aparte.',
      },
      zh: {
        headline: '我是聋人/听障人士，需要书面或手语 (ASL) 无障碍协助。',
        body: '我是聋人或听障人士，依靠视觉或美国手语 (ASL) 沟通。请勿将沉默或手语误解为反抗。我依法行使第五修正案沉默权，并在没有律师在场时保持沉默，请求提供合格 ASL 手语译员或独立纸笔。',
      },
      ar: {
        headline: 'أنا أصم / ضعيف السمع وأحتاج إلى تواصل كتابي أو لغة الإشارة (ASL).',
        body: 'أنا أصم أو ضعيف السمع وأتواصل بصريًا أو بلغة الإشارة. يرجى عدم تفسير الصمت أو حركة اليد كمقاومة. أمارس حقي في التزام الصمت دون محامٍ وأطلب مترجم ASL مؤهلًا أو دفترًا منفصلًا.',
      },
      fr: {
        headline: 'JE SUIS SOURD / MALENTENDANT ET DEMANDE UN INTERPRÈTE ASL OU UN ÉCRIT.',
        body: 'Je suis sourd ou malentendant et communique visuellement ou en langue des signes (ASL). N’interprétez pas le silence ou les signes comme une résistance. Je garde le silence sans avocat et demande un interprète ASL qualifié ou un bloc-notes.',
      },
      vi: {
        headline: 'TÔI BỊ KHIẾM THÍNH VÀ CẦN HỖ TRỢ VIẾT HOẶC NGÔN NGỮ KÝ HIỆU (ASL).',
        body: 'Tôi là người điếc hoặc khiếm thính và giao tiếp bằng thị giác hoặc ngôn ngữ ký hiệu ASL. Xin ĐỪNG hiểu lầm sự im lặng hay ký hiệu tay là chống đối. Tôi giữ im lặng khi chưa có luật sư và yêu cầu thông dịch viên ASL hoặc giấy viết riêng.',
      },
      ko: {
        headline: '저는 청각장애인이며 필담 또는 수어(ASL) 통역 지원이 필요합니다.',
        body: '저는 농인/난청인으로 시각 또는 수어(ASL)로 소통합니다. 침묵이나 수어 동작을 저항으로 오해하지 마세요. 변호인 없이 묵비권을 행사하며 공인 ASL 통역사 또는 별도 메모장을 요청합니다.',
      },
      tl: {
        headline: 'AKO AY BINGI / HARD OF HEARING AT KAILANGAN NG SULAT O ASL INTERPRETER.',
        body: 'Ako ay Bingi o may kahirapan sa pandinig at nakikipag-usap sa pamamagitan ng pagtingin o ASL. Huwag ituring na paglaban ang pananahimik o senyas ng kamay. Nananahimik ako nang walang abogado at humihiling ng ASL interpreter o hiwalay na sulatan.',
      },
      ru: {
        headline: 'Я ГЛУХОЙ / СЛАБОСЛЫШАЩИЙ И НУЖДАЮСЬ В ПИСЬМЕННОМ ОБЩЕНИИ ИЛИ ASL.',
        body: 'Я глухой или слабослышащий и общаюсь визуально либо на жестовом языке (ASL). Не принимайте молчание или жесты за сопротивление. Храню молчание без адвоката и требую переводчика ASL или отдельный блокнот.',
      },
      ht: {
        headline: 'MWEN SOUD / GEN PWOBLÈM TANDE EPI M BEZWEN EKRI OSWA ENTÈPRÈT ASL.',
        body: 'Mwen soud oswa mwen gen difikilte pou tande epi m kominike ak je oswa langaj siy (ASL). Pa pran silans oswa siy men pou rezistans. Mwen rete an silans san avoka epi m mande yon entèprèt ASL kalifye oswa papye separe.',
      },
    },
  },
  {
    id: 'observer-1st',
    category: 'daily',
    scenarios: ['observer', 'car', 'street', 'home', 'work'],
    badge: '1st Amendment · Observer / Ally',
    accent: 'amber',
    headline: 'I AM A PEACEFUL LEGAL OBSERVER / WITNESS.',
    body: 'I am exercising my 1st Amendment right to openly observe and record public officials performing official duties in a public space from a safe, non-interfering distance.\n\nIf instructed to step back behind a lawful safety perimeter, I will comply calmly while continuing to record. (Note: Private property and secure facilities may restrict filming; keep audio recording open and visible rather than covertly recording private civilian conversations.) I do not consent to seizure or deletion of my phone.',
    legal: 'Glik v. Cunniffe, 655 F.3d 78; Fields v. City of Philadelphia, 862 F.3d 353; Nieves v. Bartlett, 587 U.S. 391 (public spaces; obey lawful perimeter orders).',
    i18n: {
      es: {
        headline: 'SOY UN OBSERVADOR LEGAL PACÍFICO / TESTIGO.',
        body: 'Ejerzo mi derecho de la 1.ª Enmienda a observar y grabar abiertamente a funcionarios públicos en un espacio público desde una distancia segura sin interferir. Si me indican retroceder tras un perímetro legal, obedeceré con calma mientras sigo grabando. (Nota: propiedades privadas e instalaciones seguras pueden restringir grabaciones; mantenga el audio visible). No consiento incautar ni borrar mi teléfono.',
      },
      zh: {
        headline: '我是和平的法律观察员 / 现场见证人。',
        body: '我依据第一修正案，在公共场所从安全、不干扰的距离公开观察和录像公职人员执行公务。若被要求退至合法警戒线后，我会冷静后退并继续拍摄。（注：私人场所与受限设施可限制拍摄；请保持公开明显录影，切勿偷录私人对话。）我不同意扣押或删除我的手机内容。',
      },
      ar: {
        headline: 'أنا مراقب قانوني سلمي / شاهد.',
        body: 'أمارس حقي بموجب التعديل الأول في المراقبة والتصوير العلني للمسؤولين العموميين في مكان عام من مسافة آمنة دون تدخل. وإذا طُلب مني التراجع خلف طوق أمني قانوني سأمتثل بهدوء مع مواصلة التصوير. (الممتلكات الخاصة والمحاكم قد تحظر التصوير؛ اجعل التسجيل ظاهرًا). لا أوافق على مصادرة هاتفي أو حذف المقاطع.',
      },
      fr: {
        headline: 'JE SUIS UN OBSERVATEUR LÉGAL PACIFIQUE / TÉMOIN.',
        body: 'J’exerce mon droit (1er Amendement) d’observer et de filmer ouvertement des agents publics dans un espace public à distance sûre et sans entrave. Si l’on m’ordonne de reculer derrière un périmètre légal, j’obtempère calmement tout en continuant de filmer. Je refuse la saisie ou la suppression de mon téléphone.',
      },
      vi: {
        headline: 'TÔI LÀ NGƯỜI QUAN SÁT PHÁP LÝ ÔN HÒA / NHÂN CHỨNG.',
        body: 'Tôi thực hiện quyền Tu chính án thứ 1 để quan sát và ghi hình công khai viên chức công quyền tại nơi công cộng từ khoảng cách an toàn, không cản trở. Nếu được yêu cầu lùi lại sau vành đai an toàn hợp pháp, tôi sẽ chấp hành bình tĩnh. Tôi không đồng ý tịch thu hay xóa điện thoại.',
      },
      ko: {
        headline: '저는 평화로운 법률 감시자 / 목격자입니다.',
        body: '수정헌법 제1조에 따라 공공장소에서 안전하고 비간섭적인 거리를 유지하며 공무원의 공무 집행을 공개적으로 관찰·녹화합니다. 합법적 통제선 뒤로 물러나라는 지시 시 침착히 따르며 촬영을 이어갑니다. 휴대폰 압수나 영상 삭제에 동의하지 않습니다.',
      },
      tl: {
        headline: 'AKO AY MAPAYAPANG LEGAL OBSERVER / SAKSI.',
        body: 'Ginagamit ko ang 1st Amendment na karapatang magmasid at hayagang mag-record ng pampublikong opisyal sa pampublikong lugar mula sa ligtas na distansya. Kung utusan umatras sa legal na perimeter, susunod ako nang mahinahon. Hindi ako pumapayag na kunin o burahin ang telepono ko.',
      },
      ru: {
        headline: 'Я МИРНЫЙ ПРАВОВОЙ НАБЛЮДАТЕЛЬ / СВИДЕТЕЛЬ.',
        body: 'Я реализую право по 1-й поправке открыто наблюдать и снимать должностных лиц в общественном месте с безопасного расстояния без вмешательства. При законном требовании отойти за периметр спокойно отойду, продолжая съёмку. Не разрешаю изымать телефон или удалять записи.',
      },
      ht: {
        headline: 'MWEN SE YON OBSÈVATÈ LEGAL / TEMWEN AK LAPÈ.',
        body: 'Mwen egzèse 1ye Amannman pou m obsève epi filme piblikman ofisyèl piblik nan espas piblik a yon distans ki pa deranje. Si yo mande m fè bak dèyè yon perimèt legal, m ap fè sa ak kalm pandan m kontinye filme. Mwen pa dakò pou yo sezi telefòn mwen ni efase videyo.',
      },
    },
  },
  {
    id: 'medical-emergency',
    category: 'medical',
    scenarios: ['medical'],
    badge: 'Medical · Qualified Interpreter (ACA § 1557)',
    accent: 'emerald',
    headline: 'I REQUIRE A QUALIFIED MEDICAL INTERPRETER.',
    body: 'Before I review or sign non-emergency, surgical, or financial consent forms or discuss my medical history, please provide a qualified in-person interpreter (in my primary language or accommodation format) or a clear, lag-free VRI screen.\n\nIn an immediate life-threatening emergency, stabilization care proceeds first under EMTALA. For ongoing care and informed consent, do not ask my family or children to interpret confidential medical information.',
    legal: 'ADA Title III (28 C.F.R. § 36.303); ACA Section 1557 (45 C.F.R. Part 92); EMTALA; Rehabilitation Act § 504.',
    i18n: {
      es: {
        headline: 'REQUIERO UN INTÉRPRETE MÉDICO CALIFICADO.',
        body: 'Antes de revisar o firmar formularios de consentimiento quirúrgico, financiero o no urgente, brinden un intérprete calificado en persona o pantalla VRI clara. En emergencias vitales inmediatas la estabilización va primero (EMTALA); fuera de ello, no pidan a familiares o hijos interpretar.',
      },
      zh: {
        headline: '我需要具备资质的医疗口译员。',
        body: '在审阅或签署非紧急、手术或财务同意书或讨论病史前，请免费提供合格现场口译员或清晰流畅的 VRI 视频。危及生命的急救优先救治 (EMTALA)；知情同意与常规沟通请勿要求家属或儿童翻译。',
      },
      ar: {
        headline: 'أحتاج إلى مترجم طبي مؤهل.',
        body: 'قبل مراجعة أو توقيع نماذج الموافقة الجراحية أو المالية أو مناقشة تاريخي الطبي، يرجى توفير مترجم مؤهل حضوريًا أو شاشة VRI واضحة دون تأخير. في الطوارئ المهددة للحياة تُقدّم الرعاية المنقذة أولًا (EMTALA)، ولا يُطلب من الأسرة أو الأطفال الترجمة.',
      },
      fr: {
        headline: 'JE DEMANDE UN INTERPRÈTE MÉDICAL QUALIFIÉ.',
        body: 'Avant de lire ou signer tout consentement chirurgical, financier ou non urgent, veuillez fournir un interprète qualifié sur place ou un écran VRI fluide. En urgence vitale immédiate les soins passent d’abord (EMTALA) ; ne demandez pas à ma famille ou mes enfants d’interpréter.',
      },
      vi: {
        headline: 'TÔI CẦN THÔNG DỊCH VIÊN Y TẾ ĐỦ TIÊU CHUẨN.',
        body: 'Trước khi xem hoặc ký giấy đồng ý phẫu thuật, tài chính hay trao đổi bệnh sử, xin cung cấp thông dịch viên trực tiếp đủ chuẩn hoặc màn hình VRI rõ nét. Trong cấp cứu nguy hiểm tính mạng, ổn định cấp cứu làm trước (EMTALA); không nhờ người thân hay trẻ em dịch thay.',
      },
      ko: {
        headline: '자격을 갖춘 의료 통역사를 요청합니다.',
        body: '비응급·수술·재정 동의서를 검토·서명하거나 병력을 상담하기 전에 공인 대면 통역사(모국어 또는 접근성 지원)나 끊김 없는 VRI 화면을 제공해 주세요. 생명이 위급한 응급 안정화 처치(EMTALA)가 우선이나, 가족이나 자녀에게 통역을 맡기지 마세요.',
      },
      tl: {
        headline: 'KAILANGAN KO NG KWALIPIKADONG MEDICAL INTERPRETER.',
        body: 'Bago ko basahin o pirmahan ang hindi pang-emerhensiya, surgical, o pinansyal na consent form, magbigay ng kwalipikadong in-person interpreter o malinaw na VRI. Sa agarang panganib sa buhay, inuuna ang emergency stabilization (EMTALA); huwag ipasalin sa pamilya o bata.',
      },
      ru: {
        headline: 'МНЕ ТРЕБУЕТСЯ КВАЛИФИЦИРОВАННЫЙ МЕДИЦИНСКИЙ ПЕРЕВОДЧИК.',
        body: 'До изучения или подписания плановых, хирургических или финансовых согласий предоставьте квалифицированного очного переводчика или чёткий экран VRI без задержек. При угрозе жизни стабилизация идёт первой (EMTALA); не просите родственников или детей переводить.',
      },
      ht: {
        headline: 'MWEN BEZWEN YON ENTÈPRÈT MEDIKAL KALIFYE.',
        body: 'Anvan m revize oswa siyen fòm konsantman chiriji, finansye oswa ki pa ijans, tanpri bay yon entèprèt kalifye an pèsòn oswa yon ekran VRI klè. Nan ka ijans lavi, swen estabilizasyon fèt anvan (EMTALA); pa mande fanmi oswa timoun entèprete.',
      },
    },
  },
  {
    id: 'vri-not-working',
    category: 'medical',
    scenarios: ['medical'],
    badge: 'VRI Failure Notice · In-Person Fallback',
    accent: 'amber',
    headline: 'THIS VIDEO INTERPRETER (VRI) IS NOT EFFECTIVE.',
    body: 'The video feed is freezing, blurry, lagging, or improperly positioned for effective communication.\n\nUnder federal ADA and ACA Section 1557 regulations, when remote video interpretation fails or causes communication barriers, you must provide an in-person qualified interpreter at no cost.',
    legal: '28 C.F.R. § 36.303(f); ACA Section 1557 (45 C.F.R. Part 92) — Mandatory VRI Quality & In-Person Fallback.',
    i18n: {
      es: {
        headline: 'ESTE INTÉRPRETE POR VIDEO (VRI) NO ES EFECTIVO.',
        body: 'La señal de video se congela, se ve borrosa, tiene retraso o está mal ubicada para una comunicación efectiva. Según la ADA y la Sección 1557 de la ACA, cuando el VRI falla deben proporcionar un intérprete calificado en persona sin costo.',
      },
      zh: {
        headline: '该视频口译系统 (VRI) 无法有效沟通。',
        body: '视频画面卡顿、模糊、延迟或位置不当，无法实现有效沟通。根据联邦 ADA 与 ACA 第1557条规定，当远程视频口译失效时，机构必须免费提供合格的现场口译员。',
      },
      ar: {
        headline: 'مترجم الفيديو عن بُعد (VRI) غير فعّال.',
        body: 'البث المرئي يتجمد أو مشوش أو متأخر أو في موضع غير مناسب للتواصل الفعّال. بموجب لوائح ADA وقانون ACA القسم 1557، عند فشل VRI يجب توفير مترجم مؤهل حضوريًا مجانًا.',
      },
      fr: {
        headline: 'CET INTERPRÈTE VIDÉO (VRI) N’EST PAS EFFICACE.',
        body: 'L’image fige, est floue, présente un décalage ou est mal placée. En vertu des règlements fédéraux ADA et ACA Section 1557, lorsque la vidéo échoue, vous devez fournir gratuitement un interprète qualifié sur place.',
      },
      vi: {
        headline: 'HỆ THỐNG THÔNG DỊCH VIDEO (VRI) NÀY KHÔNG HIỆU QUẢ.',
        body: 'Hình ảnh video bị đứng, mờ, trễ hoặc đặt sai vị trí khiến không thể giao tiếp hiệu quả. Theo quy định liên bang ADA và ACA Mục 1557, khi VRI lỗi, cơ sở phải cung cấp thông dịch viên trực tiếp miễn phí.',
      },
      ko: {
        headline: '이 화상 통역(VRI)은 효과적으로 작동하지 않습니다.',
        body: '영상이 끊기거나 흐리고 지연되거나 위치가 부적절해 원활한 소통이 불가능합니다. 연방 ADA 및 ACA 섹션 1557 규정에 따라 원격 화상 통역이 실패하면 무료로 대면 공인 통역사를 제공해야 합니다.',
      },
      tl: {
        headline: 'HINDI EPEKTIBO ANG VIDEO INTERPRETER (VRI) NA ITO.',
        body: 'Ang video ay nagfi-freeze, malabo, delay, o hindi maayos ang puwesto para sa malinaw na komunikasyon. Sa ilalim ng ADA at ACA Section 1557, kapag pumalya ang VRI ay dapat magbigay ng libreng in-person qualified interpreter.',
      },
      ru: {
        headline: 'ВИДЕОПЕРЕВОДЧИК (VRI) НЕ ОБЕСПЕЧИВАЕТ ЭФФЕКТИВНУЮ СВЯЗЬ.',
        body: 'Видео зависает, размыто, отстаёт или неудобно расположено. По федеральным правилам ADA и Раздела 1557 ACA при сбое VRI учреждение обязано бесплатно предоставить очного квалифицированного переводчика.',
      },
      ht: {
        headline: 'ENTÈPRÈT VIDEYO (VRI) SA A PA EFEKTIF.',
        body: 'Imaj videyo a ap bloke, li twoub, gen reta, oswa li mal plase pou bon kominikasyon. Dapre règ federal ADA ak ACA Seksyon 1557, lè VRI pa mache, yo dwe bay yon entèprèt kalifye an pèsòn gratis.',
      },
    },
  },
];

export const IMMIGRANT_CARDS: ImmigrantCard[] = [
  {
    id: 'imm-doorstep',
    badge: 'Doorstep Red Card · 4th Amend.',
    accent: 'red',
    headline: 'I DO NOT CONSENT TO YOUR ENTRY. PLEASE SLIDE ANY JUDICIAL WARRANT UNDER THE DOOR.',
    body: 'I am exercising my 4th Amendment right not to open my door.\n\nUnless you have a judicial warrant signed by a judge or magistrate naming my exact address (note: an arrest warrant alone does not authorize entry into a third party’s home without a search warrant), I do not give you permission to enter my home. Please slide any warrant under the door or hold it up to the window. If officers claim emergency entry or force entry anyway, I will not physically resist while placing my non-consent on record. I invoke silence and require counsel and an interpreter if needed.',
    legal: 'U.S. Const. Amends. IV & V — Payton v. New York, 445 U.S. 573; Steagald v. United States, 451 U.S. 204 (Form I-200 / I-205 is NOT a judicial warrant).',
    i18n: {
      es: {
        headline: 'NO CONSIENTO SU ENTRADA. DESLICE UNA ORDEN JUDICIAL POR DEBAJO DE LA PUERTA.',
        body: 'Ejerzo mi derecho bajo la 4.ª Enmienda de no abrir la puerta. Sin una orden judicial firmada por un juez con mi dirección exacta (una orden de arresto no autoriza entrar a la casa de un tercero sin orden de registro), no autorizo su entrada. Deslice cualquier orden por debajo de la puerta o muéstrela por la ventana. Si entran a la fuerza, no resistiré físicamente y mantengo mi silencio y solicitud de abogado.',
      },
      zh: {
        headline: '我不同意您进入。请将法官签署的搜查令从门缝塞入。',
        body: '我行使第四修正案权利不开门。除非您持有法官签署并写明我准确地址的司法令状（注意：逮捕令无权无搜查令进入第三方住宅），否则我不同意进入我家。请将令状从门缝塞入或贴在窗户上。若执法人员强行进入，我不会肢体反抗并坚持保留不同意记录与沉默权。',
      },
      ar: {
        headline: 'لا أوافق على دخولكم. يرجى تمرير أي أمر قضائي من تحت الباب.',
        body: 'أمارس حقي بموجب التعديل الرابع بعدم فتح الباب. ما لم يكن لديكم أمر قضائي موقّع من قاضٍ يحمل عنواني الدقيق (أمر القبض لا يخول دخول منزل طرف ثالث دون أمر تفتيش)، لا آذن لكم بالدخول. يرجى تمرير الأمر من تحت الباب أو عرضه خلف النافذة. وإذا اقتحموا المكان فلن أقاوم جسديًا مع تسجيل عدم موافقتي والتزام الصمت.',
      },
      fr: {
        headline: 'JE NE CONSENS PAS À VOTRE ENTRÉE. GLISSEZ TOUT MANDAT JUDICIAIRE SOUS LA PORTE.',
        body: 'J’exerce mon droit (4e Amendement) de ne pas ouvrir ma porte. Sans mandat signé par un juge portant mon adresse exacte (un mandat d’arrêt ne permet pas d’entrer chez un tiers sans mandat de perquisition), je refuse l’entrée. Glissez le document sous la porte ou à la fenêtre. En cas d’entrée forcée, je ne résisterai pas physiquement tout en gardant le silence.',
      },
      vi: {
        headline: 'TÔI KHÔNG ĐỒNG Ý CHO VÀO NHÀ. XIN LUỒN TRÁT TÒA QUA KHE CỬA.',
        body: 'Tôi thực hiện quyền không mở cửa theo Tu chính án thứ 4. Nếu không có trát tòa do thẩm phán ký ghi đúng địa chỉ (trát bắt không cho phép vào nhà người thứ ba nếu thiếu trát khám xét), tôi không cho phép vào. Nếu họ phá cửa, tôi không chống đối vật lý và giữ quyền im lặng.',
      },
      ko: {
        headline: '출입에 동의하지 않습니다. 판사가 서명한 영장을 문틈으로 넣어주세요.',
        body: '수정헌법 제4조에 따라 문을 열지 않습니다. 정확한 주소와 판사 서명이 있는 사법 영장이 없다면(체포 영장만으로 제3자 주택 진입 불가) 출입에 동의하지 않습니다. 영장을 문틈으로 넣거나 창문에 보여주세요. 강제 진입 시 물리적 저항 없이 비동의를 남기고 묵비권을 행사합니다.',
      },
      tl: {
        headline: 'HINDI AKO PUMAPAYAG NA PUMASOK KAYO. IPASOK ANG JUDICIAL WARRANT SA ILALIM NG PINTO.',
        body: 'Ginagamit ko ang 4th Amendment na huwag buksan ang pinto. Kung walang judicial warrant na pirmado ng hukom na may eksaktong address ko (hindi sapat ang arrest warrant sa bahay ng ibang tao), hindi ako pumapayag pumasok. Kung pumasok nang sapilitan, hindi ako lalaban nang pisikal at mananahimik ako.',
      },
      ru: {
        headline: 'Я НЕ ДАЮ СОГЛАСИЯ НА ВХОД. ПРОСУНЬТЕ СУДЕБНЫЙ ОРДЕР ПОД ДВЕРЬ.',
        body: 'По 4-й поправке я не открываю дверь. Без ордера, подписанного судьёй с моим точным адресом (ордер на арест сам по себе не даёт права входить в жильё третьего лица без ордера на обыск), я не разрешаю вход. При силовом входе не сопротивляюсь физически и храню молчание.',
      },
      ht: {
        headline: 'MWEN PA DAKÒ POU NOU ANTRE. GLISE NENPÒT MANDA JIDISYÈ ANBA PÒT LA.',
        body: 'Mwen egzèse dwa 4yèm Amannman pou m pa louvri pòt mwen. San manda jij siyen ak adrès egzak mwen (yon manda arestasyon sèlman pa pèmèt antre kay yon lòt moun san manda fouy), mwen pa pèmèt antre. Si yo fòse antre, mwen pap reziste fizikman epi m ap rete an silans.',
      },
    },
  },
  {
    id: 'imm-consulate-diplomat',
    badge: 'Consular Access · Vienna Convention Art. 36',
    accent: 'red',
    headline: 'I REQUEST IMMEDIATE CONTACT WITH MY CONSULATE / DIPLOMATIC REPRESENTATIVE & LAWYER.',
    body: 'Pursuant to Article 36 of the Vienna Convention on Consular Relations and 8 C.F.R. § 236.1(e), I invoke my right to have authorities notify my home country’s consulate or diplomatic representative without delay and permit private communication with a consular officer, my immigration or defense attorney, and a qualified interpreter in my language before questioning or signing forms.',
    legal: 'Vienna Convention on Consular Relations Art. 36; 8 C.F.R. § 236.1(e); 8 U.S.C. § 1362; U.S. Const. Amend. V.',
    i18n: {
      es: {
        headline: 'SOLICITO CONTACTO INMEDIATO CON MI CONSULADO / DIPLOMÁTICO Y MI ABOGADO.',
        body: 'Conforme al Artículo 36 de la Convención de Viena y 8 C.F.R. § 236.1(e), exijo que notifiquen sin demora a mi consulado o representante diplomático y me permitan comunicación privada con un funcionario consular, mi abogado de inmigración o defensa y un intérprete calificado antes de responder o firmar.',
      },
      zh: {
        headline: '我要求立即联系我的领事馆 / 外交代表及我的律师。',
        body: '根据《维也纳领事关系公约》第36条及 8 C.F.R. § 236.1(e)，我要求立即通知本国领事馆或外交代表机构，并在任何询问或签字前，允许我与领事官员、移民/辩护律师及合格口译员私下联络。',
      },
      ar: {
        headline: 'أطلب الاتصال الفوري بقنصليتي أو ممثلي الدبلوماسي ومحاميّ.',
        body: 'وفقًا للمادة 36 من اتفاقية فيينا للعلاقات القنصلية و8 C.F.R. § 236.1(e)، أطلب إخطار قنصلية بلدي أو ممثلي الدبلوماسي فورًا والسماح لي بالتواصل الخاص مع مسؤول قنصلي ومحامي هجرة/دفاع ومترجم مؤهل بلغتي قبل أي استجواب أو توقيع.',
      },
      fr: {
        headline: 'JE DEMANDE À CONTACTER IMMÉDIATEMENT MON CONSULAT / DIPLOMATE ET MON AVOCAT.',
        body: 'Conformément à l’article 36 de la Convention de Vienne et au 8 C.F.R. § 236.1(e), je demande la notification immédiate de mon consulat ou représentant diplomatique et un échange privé avec un agent consulaire, mon avocat et un interprète qualifié avant toute question ou signature.',
      },
      vi: {
        headline: 'TÔI YÊU CẦU LIÊN HỆ NGAY LÃNH SỰ QUÁN / ĐẠI DIỆN NGOẠI GIAO & LUẬT SƯ.',
        body: 'Theo Điều 36 Công ước Viên và 8 C.F.R. § 236.1(e), tôi yêu cầu thông báo ngay cho lãnh sự quán hoặc đại diện ngoại giao nước tôi và cho tôi liên hệ riêng với viên chức lãnh sự, luật sư di trú/bào chữa và thông dịch viên đủ chuẩn trước khi hỏi hoặc ký giấy tờ.',
      },
      ko: {
        headline: '즉시 자국 영사관/외교 대표 및 변호사와의 연락을 요청합니다.',
        body: '비엔나 영사관계 협약 제36조 및 8 C.F.R. § 236.1(e)에 따라 지체 없이 자국 영사관이나 외교 대표에게 통지하고, 질문이나 서류 서명 전에 영사관원·이민/형사 변호인·공인 통역사와 비공개 연락할 권리를 행사합니다.',
      },
      tl: {
        headline: 'HUMIHILING AKO NG AGARANG KONTAK SA AKING KONSULADO / DIPLOMAT AT ABOGADO.',
        body: 'Alinsunod sa Artikulo 36 ng Vienna Convention at 8 C.F.R. § 236.1(e), hinihiling kong abisuhan agad ang konsulado o diplomatikong kinatawan ng aking bansa at bigyan ako ng pribadong pakikipag-usap sa consular officer, abogado, at interpreter bago magtanong o pumirma.',
      },
      ru: {
        headline: 'ТРЕБУЮ НЕМЕДЛЕННОЙ СВЯЗИ С КОНСУЛЬСТВОМ / ДИППРЕДСТАВИТЕЛЕМ И АДВОКАТОМ.',
        body: 'Согласно статье 36 Венской конвенции и 8 C.F.R. § 236.1(e), требую немедленно уведомить консульство или дипмиссию моей страны и обеспечить связь с консулом, иммиграционным/защитным адвокатом и квалифицированным переводчиком до любых вопросов и подписей.',
      },
      ht: {
        headline: 'MWEN MANDE KONTAK IMEDYA AK KONSILA / REPREZANTAN DIPLOMATIK MWEN AK AVOKA.',
        body: 'Dapre Atik 36 Konvansyon Vyèn ak 8 C.F.R. § 236.1(e), mwen egzije otorite yo avèti konsila oswa reprezantan diplomatik peyi mwen san reta epi pèmèt mwen pale an prive ak yon ofisyèl konsila, avoka imigrasyon/defans mwen ak yon entèprèt kalifye anvan nenpòt kesyon oswa siyati.',
      },
    },
  },
  {
    id: 'imm-street-silence',
    badge: 'Detained / Street Red Card',
    accent: 'red',
    headline: 'I AM INVOKING MY 5TH AMENDMENT RIGHT TO REMAIN SILENT.',
    body: 'I choose to remain silent under the 5th Amendment and will not participate in substantive discussions without an attorney and a qualified interpreter if needed.\n\nI do not consent to any search of my person, bags, vehicle, or electronic device. Am I being detained, or am I free to leave?',
    legal: 'U.S. Const. Amends. IV & V; Riley v. California, 573 U.S. 373 (2014).',
    i18n: {
      es: {
        headline: 'INVOQUO MI DERECHO DE LA 5.ª ENMIENDA A GUARDAR SILENCIO.',
        body: 'Elijo guardar silencio bajo la 5.ª Enmienda y no participaré en conversaciones sustantivas sin un abogado y un intérprete calificado si es necesario. No consiento registros de mi persona, bolsos, vehículo ni teléfono. ¿Estoy detenido o soy libre de irme?',
      },
      zh: {
        headline: '我行使第五修正案保持沉默的权利。',
        body: '我依据第五修正案选择保持沉默，没有律师及必要的合格口译员在场时不参与实质对话。我不同意搜查我的人身、随身包、车辆或手机。我是否被拘留，还是可以离开？',
      },
      ar: {
        headline: 'أمارس حقي في التزام الصمت بموجب التعديل الخامس.',
        body: 'أختار الصمت بموجب التعديل الخامس ولن أشارك في نقاشات جوهرية دون محامٍ ومترجم مؤهل عند الحاجة. لا أوافق على تفتيش شخصي أو حقائبي أو سيارتي أو هاتفي. هل أنا محتجز أم حر في المغادرة؟',
      },
      fr: {
        headline: 'J’INVOQUE MON DROIT AU SILENCE (5E AMENDEMENT).',
        body: 'Je choisis de garder le silence (5e Amendement) et ne participerai à aucune discussion de fond sans avocat et interprète qualifié si besoin. Je ne consens à aucune fouille de ma personne, sacs, véhicule ou téléphone. Suis-je détenu ou libre de partir ?',
      },
      vi: {
        headline: 'TÔI THỰC HIỆN QUYỀN IM LẶNG THEO TU CHÍNH ÁN THỨ 5.',
        body: 'Tôi chọn giữ im lặng theo Tu chính án thứ 5 và không trao đổi nội dung khi chưa có luật sư và thông dịch viên đủ chuẩn nếu cần. Tôi không đồng ý khám người, túi xách, xe hay điện thoại. Tôi có bị giữ hay được rời đi?',
      },
      ko: {
        headline: '수정헌법 제5조에 따라 묵비권을 행사합니다.',
        body: '수정헌법 제5조에 따라 묵비권을 행사하며 변호사와 필요 시 공인 통역사 없이 실질적인 대화에 응하지 않겠습니다. 신체, 가방, 차량, 휴대폰 수색에 동의하지 않습니다. 구금 중입니까, 가도 됩니까?',
      },
      tl: {
        headline: 'GINAGAMIT KO ANG 5TH AMENDMENT NA KARAPATANG MANAHIMIK.',
        body: 'Pinipili kong manahimik sa ilalim ng 5th Amendment at hindi sasali sa usapan nang walang abogado at interpreter kung kailangan. Hindi ako pumapayag sa paghalughog sa akin, gamit, sasakyan, o telepono. Nakadetine ba ako o malayang umalis?',
      },
      ru: {
        headline: 'Я ИСПОЛЬЗУЮ 5-Ю ПОПРАВКУ И ХРАНЮ МОЛЧАНИЕ.',
        body: 'Я выбираю молчание по 5-й поправке и не буду вести разговоры по существу без адвоката и при необходимости квалифицированного переводчика. Я не согласен на обыск себя, вещей, машины или телефона. Я задержан или могу идти?',
      },
      ht: {
        headline: 'MWEN ITILIZE DWA 5YÈM AMANNMAN POU MWEN RETE AN SILANS.',
        body: 'Mwen chwazi rete an silans dapre 5yèm Amannman epi m pap patisipe nan diskisyon san avoka ak entèprèt kalifye si sa nesesè. Mwen pa dakò pou fouye m, sak mwen, machin mwen ni telefòn mwen. Èske m detni oswa m lib pou m ale?',
      },
    },
  },
  {
    id: 'imm-no-sign',
    badge: 'Do Not Sign Without Lawyer & Translation',
    accent: 'amber',
    headline: 'I WILL NOT SIGN ANY DOCUMENT WITHOUT SPEAKING TO AN ATTORNEY.',
    body: 'I do not waive my right to a hearing before an immigration or criminal judge.\n\nI will NOT sign any Form I-826, waiver, voluntary departure, stipulated removal, or other legal forms until I have consulted with a qualified immigration or defense attorney, received a complete accurate translation in my language, and had access to my consulate if requested.',
    legal: 'U.S. Const. Amends. V & VI; 8 U.S.C. § 1362; 8 C.F.R. § 236.1(e).',
    i18n: {
      es: {
        headline: 'NO FIRMARÉ NINGÚN DOCUMENTO SIN HABLAR CON UN ABOGADO.',
        body: 'No renuncio a mi derecho a una audiencia ante un juez. NO firmaré salida voluntaria ni otros formularios legales hasta consultar con un abogado y recibir una traducción completa si es necesario.',
      },
      zh: {
        headline: '在咨询律师之前，我不会签署任何文件。',
        body: '我不放弃在法官面前举行听证会的权利。在咨询律师并获得完整翻译（如有需要）之前，我不会签署任何文件。',
      },
      ar: {
        headline: 'لن أوقّع على أي مستند دون التحدث مع محامٍ.',
        body: 'لا أتنازل عن حقي في المثول أمام قاضٍ. لن أوقّع على أي أوراق قانونية قبل استشارة محامٍ والحصول على ترجمة كاملة عند الحاجة.',
      },
      fr: {
        headline: 'JE NE SIGNERAI AUCUN DOCUMENT SANS PARLER À UN AVOCAT.',
        body: 'Je ne renonce pas à mon droit à une audience devant un juge. Je NE signerai aucun départ volontaire ou autre formulaire avant d’avoir consulté un avocat et obtenu une traduction complète si besoin.',
      },
      vi: {
        headline: 'TÔI SẼ KHÔNG KÝ BẤT KỲ TÀI LIỆU NÀO NẾU CHƯA NÓI CHUYỆN VỚI LUẬT SƯ.',
        body: 'Tôi không từ bỏ quyền được xét xử trước thẩm phán. Tôi sẽ KHÔNG ký giấy tự nguyện rời đi hay biểu mẫu pháp lý nào cho đến khi tham vấn luật sư và có bản dịch đầy đủ nếu cần.',
      },
      ko: {
        headline: '변호사와 상담하기 전에는 어떠한 서류에도 서명하지 않겠습니다.',
        body: '판사 앞에서 심리를 받을 권리를 포기하지 않습니다. 변호사와 상담하고 필요 시 완전한 번역을 제공받기 전까지는 자진 출국이나 어떤 법적 서류에도 서명하지 않겠습니다.',
      },
      tl: {
        headline: 'HINDI AKO PIPIRMA SA ANUMANG DOKUMENTO NANG WALANG ABOGADO.',
        body: 'Hindi ko isinusuko ang karapatan sa pagdinig sa harap ng hukom. HINDI ako pipirma ng voluntary departure o anumang legal na papeles hanggang makausap ang abogado at maisalin nang buo kung kailangan.',
      },
      ru: {
        headline: 'Я НЕ ПОДПИШУ НИКАКИХ ДОКУМЕНТОВ БЕЗ КОНСУЛЬТАЦИИ С АДВОКАТОМ.',
        body: 'Я не отказываюсь от права на слушание перед судьёй. Я НЕ подпишу согласие на добровольный выезд или иные формы без консультации адвоката и полного перевода при необходимости.',
      },
      ht: {
        headline: 'MWEN PAP SIYEN OKENN DOKIMAN SAN PALE AK YON AVOKA.',
        body: 'Mwen pa renonse dwa mwen pou m parèt devan yon jij. Mwen PAP siyen depa volontè ni okenn papye legal jiskaske m konsilte yon avoka epi m jwenn tradiksyon konplè si sa nesesè.',
      },
    },
  },
  {
    id: 'imm-interpreter',
    badge: 'Qualified Interpreter & Lawyer Request',
    accent: 'blue',
    headline: 'I REQUIRE A QUALIFIED INTERPRETER IN MY LANGUAGE AND AN ATTORNEY.',
    body: 'I am choosing to remain silent under the 5th Amendment and require a qualified spoken-language interpreter in my primary language and an immigration or defense attorney before any interview, pedigree questions, or legal discussion.\n\nPlease cease substantive questioning until my lawyer and a qualified interpreter are present. Do not rely on untrained officers, bystanders, or children to interpret.',
    legal: 'U.S. Const. Amends. V–VI; 8 U.S.C. § 1362; Title VI / Federal Language Access Standards.',
    i18n: {
      es: {
        headline: 'PUEDO REQUERIR UN ABOGADO Y UN INTÉRPRETE CALIFICADO.',
        body: 'Elijo guardar silencio bajo la 5.ª Enmienda y requiero un abogado y un intérprete calificado si es necesario antes de cualquier conversación legal. Detenga las preguntas hasta que estén presentes y no pida a niños o transeúntes interpretar.',
      },
      zh: {
        headline: '我可能需要律师和具备资质的口译员。',
        body: '我依据第五修正案保持沉默，在任何法律对话前需要律师及必要的合格口译员到场。请暂停实质询问直至其到场，勿让儿童或旁观者代为翻译。',
      },
      ar: {
        headline: 'قد أحتاج إلى محامٍ ومترجم فوري مؤهل.',
        body: 'أختار الصمت بموجب التعديل الخامس وأطلب محاميًا ومترجمًا مؤهلًا عند الحاجة قبل أي نقاش قانوني. يرجى وقف الاستجواب حتى حضورهما وعدم الاستعانة بالأطفال أو المارة للترجمة.',
      },
      fr: {
        headline: 'JE PEUX REQUÉRIR UN AVOCAT ET UN INTERPRÈTE QUALIFIÉ.',
        body: 'Je choisis le silence (5e Amendement) et demande un avocat et un interprète qualifié si besoin avant toute discussion juridique. Cessez les questions de fond jusqu’à leur présence et ne demandez pas à des enfants d’interpréter.',
      },
      vi: {
        headline: 'TÔI CÓ THỂ CẦN LUẬT SƯ VÀ THÔNG DỊCH VIÊN ĐỦ TIÊU CHUẨN.',
        body: 'Tôi chọn giữ im lặng theo Tu chính án thứ 5 và yêu cầu luật sư cùng thông dịch viên đủ chuẩn nếu cần trước mọi trao đổi pháp lý. Xin ngừng hỏi cho đến khi họ có mặt và không nhờ trẻ em hay người qua đường dịch.',
      },
      ko: {
        headline: '변호사와 공인 통역사가 필요할 수 있습니다.',
        body: '수정헌법 제5조에 따라 묵비권을 선택하며, 모든 법률 논의 전 변호사와 필요 시 공인 통역사의 입회를 요구합니다. 이들이 올 때까지 질문을 멈추고 어린이나 행인에게 통역을 요청하지 마세요.',
      },
      tl: {
        headline: 'MAAARI AKONG MANGAILANGAN NG ABOGADO AT KWALIPIKADONG INTERPRETER.',
        body: 'Pinipili kong manahimik sa ilalim ng 5th Amendment at humihiling ng abogado at kwalipikadong interpreter kung kailangan bago ang anumang legal na usapan. Itigil ang pagtatanong at huwag ipasalin sa bata o nakapaligid.',
      },
      ru: {
        headline: 'МНЕ МОГУТ ПОТРЕБОВАТЬСЯ АДВОКАТ И КВАЛИФИЦИРОВАННЫЙ ПЕРЕВОДЧИК.',
        body: 'Я храню молчание по 5-й поправке и требую адвоката и при необходимости квалифицированного переводчика до любых юридических бесед. Прекратите допрос до их прибытия и не просите детей или прохожих переводить.',
      },
      ht: {
        headline: 'MWEN KA BEZWEN YON AVOKA AK YON ENTÈPRÈT KALIFYE.',
        body: 'Mwen chwazi rete an silans dapre 5yèm Amannman epi m mande yon avoka ak yon entèprèt kalifye anvan nenpòt diskisyon legal. Tanpri sispann kesyone m jiskaske yo la epi pa mande timoun oswa moun k ap pase pou entèprete.',
      },
    },
  },
];

export const WARRANT_CHECKS: WarrantCheckItem[] = [
  {
    id: 'w_judge',
    en: 'Signed by a Judge or Magistrate (NOT an ICE / DHS officer or supervisor)',
    i18n: {
      es: 'Firmada por un Juez o Magistrado (NO por un oficial o supervisor de ICE / DHS)',
      zh: '由法官或治安法官签署（而非 ICE / 国土安全部官员）',
      ar: 'موقّع من قاضٍ أو قاضي صلح (وليس من ضابط ICE أو DHS)',
      fr: 'Signé par un juge ou magistrat (PAS par un agent ICE / DHS)',
      vi: 'Có chữ ký của Thẩm phán (KHÔNG phải nhân viên ICE / DHS)',
      ko: '판사 또는 치안판사의 서명이 있음 (ICE/DHS 직원이 아님)',
      tl: 'Pirmado ng Hukom o Mahistrado (HINDI ng opisyal ng ICE / DHS)',
      ru: 'Подписан судьёй или магистратом (НЕ сотрудником ICE / DHS)',
      ht: 'Siyen pa yon Jij oswa Majistra (PA pa yon ajan ICE / DHS)',
    },
  },
  {
    id: 'w_court',
    en: 'Issued by a U.S. District Court or State Court (NOT "Department of Homeland Security" / Form I-200 or I-205)',
    i18n: {
      es: 'Emitida por un Tribunal Federal o Estatal (NO "Department of Homeland Security" / Formulario I-200 o I-205)',
      zh: '由美国联邦地区法院或州法院签发（而非“国土安全部” / I-200 或 I-205 表格）',
      ar: 'صادر عن محكمة فيدرالية أو محكمة ولاية (وليس من وزارة الأمن الداخلي / نموذج I-200 أو I-205)',
      fr: 'Délivré par un tribunal fédéral ou d’État (PAS "Department of Homeland Security" / Form I-200 ou I-205)',
      vi: 'Do Tòa án Liên bang hoặc Tiểu bang cấp (KHÔNG phải Bộ An ninh Nội địa / Mẫu I-200 hoặc I-205)',
      ko: '연방 지방법원 또는 주 법원 발행 (국토안보부 / 양식 I-200, I-205가 아님)',
      tl: 'Inisyu ng U.S. District Court o State Court (HINDI Department of Homeland Security / Form I-200 o I-205)',
      ru: 'Выдан федеральным судом или судом штата (НЕ DHS / форма I-200 или I-205)',
      ht: 'Soti nan yon Tribinal Federal oswa Tribinal Eta (PA "Department of Homeland Security" / Fòm I-200 oswa I-205)',
    },
  },
  {
    id: 'w_address',
    en: 'Lists your exact street address & specific areas/items to be searched',
    i18n: {
      es: 'Indica su dirección exacta y las áreas específicas a registrar',
      zh: '写明您的准确街道地址及具体搜查范围',
      ar: 'يذكر عنوانك الدقيق والمناطق المحددة للتفتيش',
      fr: 'Indique votre adresse exacte et les zones précises à fouiller',
      vi: 'Ghi rõ chính xác địa chỉ nhà bạn và khu vực cụ thể được khám xét',
      ko: '정확한 주소와 구체적인 수색 대상이 기재되어 있음',
      tl: 'Nakalista ang iyong eksaktong address at mga lugar na hahalughugin',
      ru: 'Указан ваш точный адрес и конкретные зоны обыска',
      ht: 'Gen adrès egzak ou ak zòn espesifik pou fouye a ekri sou li',
    },
  },
  {
    id: 'w_date',
    en: 'Date is current and not expired',
    i18n: {
      es: 'La fecha es vigente y no está vencida',
      zh: '日期在有效期内且未过期',
      ar: 'التاريخ ساري المفعول وغير منتهٍ',
      fr: 'La date est valide et non expirée',
      vi: 'Ngày cấp còn hiệu lực và chưa hết hạn',
      ko: '날짜가 유효하며 만료되지 않음',
      tl: 'Ang petsa ay kasalukuyan at hindi pa paso',
      ru: 'Дата действительна и срок не истёк',
      ht: 'Dat la valid epi li poko ekspire',
    },
  },
];

export const IMMIGRANT_TTS_PHRASES: ImmigrantTtsPhrase[] = [
  {
    en: 'I do not consent to your entry. Please slide a judicial warrant signed by a judge under the door.',
    i18n: {
      es: 'No consiento su entrada. Deslice una orden firmada por un juez por debajo de la puerta.',
      zh: '我不同意您进入。请将法官签署的搜查令从门缝塞入。',
      ar: 'لا أوافق على دخولكم. يرجى تمرير أمر قضائي موقّع من قاضٍ من تحت الباب.',
      fr: 'Je ne consens pas à votre entrée. Glissez un mandat signé par un juge sous la porte.',
      vi: 'Tôi không đồng ý cho vào. Xin luồn trát do thẩm phán ký qua khe cửa.',
      ko: '출입에 동의하지 않습니다. 판사가 서명한 영장을 문틈으로 넣어주세요.',
      tl: 'Hindi ako pumapayag na pumasok kayo. Ipasok ang warrant na pirmado ng hukom sa ilalim ng pinto.',
      ru: 'Я не разрешаю вход. Просуньте ордер с подписью судьи под дверь.',
      ht: 'Mwen pa dakò pou nou antre. Glise yon manda jij siyen anba pòt la.',
    },
  },
  {
    en: 'I am choosing to remain silent under the Fifth Amendment. I want an attorney and a qualified interpreter if needed before any questioning.',
    i18n: {
      es: 'Elijo guardar silencio bajo la Quinta Enmienda. Quiero un abogado y un intérprete calificado antes de cualquier pregunta.',
      zh: '我选择依据第五修正案保持沉默。在任何询问前我要求律师与必要的合格口译员到场。',
      ar: 'أختار الصمت بموجب التعديل الخامس وأطلب محاميًا ومترجمًا مؤهلًا عند الحاجة قبل أي استجواب.',
      fr: 'Je choisis de garder le silence (5e Amendement) et demande un avocat et un interprète qualifié avant toute question.',
      vi: 'Tôi chọn giữ im lặng theo Tu chính án thứ 5 và yêu cầu luật sư cùng thông dịch viên trước khi trả lời.',
      ko: '수정헌법 제5조에 따라 묵비권을 행사하며 변호사와 필요 시 공인 통역사를 요청합니다.',
      tl: 'Pinipili kong manahimik sa ilalim ng Fifth Amendment at humihiling ako ng abogado at interpreter.',
      ru: 'Я выбираю молчание по Пятой поправке и требую адвоката и переводчика до любых вопросов.',
      ht: 'Mwen chwazi rete an silans dapre 5yèm Amannman epi mwen mande yon avoka ak yon entèprèt.',
    },
  },
  {
    en: 'I will not sign any waivers or documents until I speak with an attorney.',
    i18n: {
      es: 'No firmaré ninguna renuncia ni documento hasta hablar con un abogado.',
      zh: '在咨询律师之前，我不会签署任何放弃声明或文件。',
      ar: 'لن أوقّع على أي تنازل أو مستند حتى أتحدث مع محامٍ.',
      fr: 'Je ne signerai aucune renonciation ni document avant d’avoir parlé à un avocat.',
      vi: 'Tôi sẽ không ký bất kỳ giấy tờ nào cho đến khi nói chuyện với luật sư.',
      ko: '변호사와 상담하기 전까지 어떤 서류에도 서명하지 않겠습니다.',
      tl: 'Hindi ako pipirma sa anumang dokumento hanggang makausap ko ang abogado.',
      ru: 'Я не подпишу никаких документов, пока не поговорю с адвокатом.',
      ht: 'Mwen pap siyen okenn dokiman jiskaske m pale ak yon avoka.',
    },
  },
  {
    en: 'I do not consent to a search of my person, home, vehicle, or cell phone. Am I being detained, or am I free to leave?',
    i18n: {
      es: 'No consiento el registro de mi persona, hogar, vehículo ni celular. ¿Estoy detenido o soy libre de irme?',
      zh: '我不同意搜查我的人身、住所、车辆或手机。我是否被拘留，还是可以离开？',
      ar: 'لا أوافق على تفتيش شخصي أو منزلي أو سيارتي أو هاتفي. هل أنا محتجز أم حر في المغادرة؟',
      fr: 'Je ne consens à aucune fouille de ma personne, maison, voiture ou téléphone. Suis-je détenu ou libre de partir ?',
      vi: 'Tôi không đồng ý khám người, nhà, xe hay điện thoại. Tôi có bị giữ hay được rời đi?',
      ko: '신체, 집, 차량, 휴대폰 수색에 동의하지 않습니다. 구금 중입니까, 가도 됩니까?',
      tl: 'Hindi ako pumapayag sa paghalughog sa akin, bahay, sasakyan, o cellphone. Nakadetine ba ako o malayang umalis?',
      ru: 'Я не согласен на обыск себя, дома, машины или телефона. Я задержан или могу идти?',
      ht: 'Mwen pa dakò pou yo fouye m, kay mwen, machin mwen ni telefòn mwen. Èske m detni oswa m lib pou m ale?',
    },
  },
  {
    en: 'Even if you claim an arrest warrant for someone else or emergency entry, I do not consent to entry without a judicial search warrant, and I am not physically resisting.',
    i18n: {
      es: 'Incluso si alegan una orden de arresto para otra persona o emergencia, no consiento la entrada sin orden judicial de registro, y no resisto físicamente.',
      zh: '即使您声称持有他人的逮捕令或属于紧急进入，在没有司法搜查令的情况下我仍不同意进入，且我不作肢体反抗。',
      ar: 'حتى لو ادعيتم وجود أمر قبض لشخص آخر أو حالة طوارئ، لا أوافق على الدخول دون أمر تفتيش قضائي، ولن أقاوم جسديًا.',
      fr: 'Même si vous invoquez un mandat d’arrêt visant un tiers ou une urgence, je ne consens pas à l’entrée sans mandat de perquisition judiciaire, et je ne résiste pas physiquement.',
      vi: 'Ngay cả khi quý vị nêu trát bắt người khác hoặc tình huống khẩn cấp, tôi vẫn không đồng ý cho vào nếu thiếu trát khám xét của tòa án, và tôi không chống đối vật lý.',
      ko: '타인에 대한 체포 영장이나 긴급 출입을 주장하시더라도 법원의 수색 영장 없이는 출입에 동의하지 않으며, 물리적으로 저항하지 않습니다.',
      tl: 'Kahit igiit ninyo ang arrest warrant para sa ibang tao o emergency, hindi ako pumapayag pumasok nang walang judicial search warrant, at hindi ako lumalaban nang pisikal.',
      ru: 'Даже если вы ссылаетесь на ордер на арест другого лица или крайнюю необходимость, я не даю согласия на вход без судебного ордера на обыск и не оказываю физического сопротивления.',
      ht: 'Menm si nou deklare yon manda arestasyon pou yon lòt moun oswa ijans, mwen pa dakò pou antre san manda fouy jij siyen, epi m pap reziste fizikman.',
    },
  },
  {
    en: 'I request immediate notification and private contact with my country’s consulate or diplomatic representative under Article 36 of the Vienna Convention, my immigration lawyer, and a qualified interpreter.',
    i18n: {
      es: 'Solicito notificación inmediata y contacto privado con mi consulado o representante diplomático según el Artículo 36 de la Convención de Viena, mi abogado de inmigración y un intérprete calificado.',
      zh: '根据《维也纳领事关系公约》第36条，我要求立即通知并私下联系本国领事馆或外交代表、我的移民律师和合格口译员。',
      ar: 'أطلب الإخطار الفوري والتواصل الخاص مع قنصلية بلدي أو ممثلي الدبلوماسي بموجب المادة 36 من اتفاقية فيينا ومحامي الهجرة ومترجم مؤهل.',
      fr: 'Je demande la notification immédiate et un contact privé avec mon consulat ou représentant diplomatique (Convention de Vienne Art. 36), mon avocat et un interprète qualifié.',
      vi: 'Tôi yêu cầu thông báo ngay và liên hệ riêng với lãnh sự quán hoặc đại diện ngoại giao theo Điều 36 Công ước Viên, luật sư di trú và thông dịch viên đủ chuẩn.',
      ko: '비엔나 협약 제36조에 따라 자국 영사관 또는 외교 대표에게 즉시 통지하고 이민 변호사 및 공인 통역사와 연락할 수 있게 해주세요.',
      tl: 'Hinihiling ko ang agarang abiso at pribadong pakikipag-ugnayan sa konsulado o diplomatiko ng bansa ko sa ilalim ng Vienna Convention Art. 36, sa aking immigration lawyer, at sa interpreter.',
      ru: 'Требую немедленно уведомить и обеспечить связь с консульством или диппредставителем моей страны по статье 36 Венской конвенции, моим иммиграционным адвокатом и переводчиком.',
      ht: 'Mwen mande avètisman imedya ak kontak prive ak konsila oswa reprezantan diplomatik peyi mwen dapre Atik 36 Konvansyon Vyèn, avoka imigrasyon mwen, ak yon entèprèt kalifye.',
    },
  },
  {
    en: 'I do not understand legal English well enough to proceed safely. I require a qualified interpreter in my primary language before any interview or signing.',
    i18n: {
      es: 'No entiendo el inglés legal lo suficiente para proceder con seguridad. Requiero un intérprete calificado en mi idioma antes de cualquier entrevista o firma.',
      zh: '我无法充分理解法律英语，无法安全沟通。在任何面谈或签字前，我需要母语合格口译员。',
      ar: 'لا أفهم الإنجليزية القانونية بالقدر الكافي للتواصل بأمان. أحتاج إلى مترجم مؤهل بلغتي الأساسية قبل أي مقابلة أو توقيع.',
      fr: 'Je ne maîtrise pas suffisamment l’anglais juridique. J’exige un interprète qualifié dans ma langue avant tout entretien ou signature.',
      vi: 'Tôi không đủ hiểu tiếng Anh pháp lý để trả lời an toàn. Tôi cần thông dịch viên đủ chuẩn bằng ngôn ngữ của mình trước khi phỏng vấn hay ký giấy.',
      ko: '법률 영어를 충분히 이해하지 못하므로 안전하게 진행할 수 없습니다. 면담이나 서명 전에 제 모국어 공인 통역사를 요청합니다.',
      tl: 'Hindi ko sapat na nauunawaan ang legal English. Kailangan ko ng kwalipikadong interpreter sa aking wika bago ang anumang panayam o pagpirma.',
      ru: 'Я недостаточно понимаю юридический английский. До любого опроса или подписи мне требуется квалифицированный переводчик на мой родной язык.',
      ht: 'Mwen pa konprann Anglè legal ase pou m reponn san danje. Mwen bezwen yon entèprèt kalifye nan lang mwen anvan nenpòt entèvyou oswa siyati.',
    },
  },
];

export const OFFICER_ACCOUNTABILITY_PROMPTS: AccountabilityPrompt[] = [
  {
    id: 'acc-terry-basis',
    context: 'questioning',
    scenarios: ['car', 'street', 'home', 'work', 'ada'],
    tag: 'Reasonable Suspicion · Terry / Rodriguez',
    question:
      'Officer, am I being detained or am I free to leave? If I am detained, what specific criminal offense do you have reasonable suspicion that I committed?',
    impact:
      'Courts suppress evidence and award § 1983 unlawful-detention damages when video shows an officer detaining someone on a hunch or saying "you have to answer me."',
    legal: 'Terry v. Ohio, 392 U.S. 1; Rodriguez v. United States, 575 U.S. 348.',
    i18n: {
      es: {
        tag: 'Sospecha Razonable · Terry / Rodriguez',
        question: 'Oficial, ¿estoy detenido o soy libre de irme? Si estoy detenido, ¿qué delito específico sospecha razonablemente que cometí?',
        impact: 'Ayuda a documentar si existe base legal de detención o si la parada es voluntaria.',
      },
      zh: {
        tag: '合理怀疑依据 · Terry / Rodriguez',
        question: '警官，我是否被拘留还是可以离开？若被拘留，您合理怀疑我涉嫌哪一项具体犯罪？',
        impact: '记录警方是否具有法定合理怀疑依据或是在无依据情况下拖延。',
      },
      ar: {
        tag: 'الاشتباه المعقول · Terry / Rodriguez',
        question: 'يا حضرة الضابط، هل أنا محتجز أم حر في المغادرة؟ وإذا كنت محتجزًا، ما الجريمة المحددة التي لديكم اشتباه معقول بارتكابها؟',
        impact: 'يوثّق أمام الكاميرا ما إذا كان التوقيف مبنيًا على اشتباه معقول محدد.',
      },
      fr: {
        tag: 'Soupçon Raisonnable · Terry / Rodriguez',
        question: 'Agent, suis-je détenu ou libre de partir ? Si je suis détenu, quelle infraction précise me soupçonnez-vous raisonnablement d’avoir commise ?',
        impact: 'Documente si la détention repose sur un motif légal précis.',
      },
      vi: {
        tag: 'Nghi Ngờ Hợp Lý · Terry / Rodriguez',
        question: 'Thưa cảnh sát, tôi có bị tạm giữ hay được rời đi? Nếu bị giữ, quý vị có nghi ngờ hợp lý về tội danh cụ thể nào?',
        impact: 'Ghi nhận trước camera liệu việc giữ người có căn cứ pháp lý hay không.',
      },
      ko: {
        tag: '합리적 의심 · Terry / Rodriguez',
        question: '경찰관님, 저는 구금 중입니까, 가도 됩니까? 구금 중이라면 어떤 구체적 범죄 혐의에 대한 합리적 의심이 있습니까?',
        impact: '영상을 통해 적법한 구금 사유가 있는지 기록으로 남깁니다.',
      },
      tl: {
        tag: 'Reasonable Suspicion · Terry / Rodriguez',
        question: 'Opisyal, nakadetine ba ako o malayang umalis? Kung nakadetine, anong tiyak na krimen ang may makatuwirang hinala laban sa akin?',
        impact: 'Nagdodokumento sa video kung may legal na batayan ang paghinto.',
      },
      ru: {
        tag: 'Обоснованное Подозрение · Terry / Rodriguez',
        question: 'Офицер, я задержан или могу уйти? Если задержан, в каком конкретном правонарушении вы меня обоснованно подозреваете?',
        impact: 'Фиксирует на видео наличие или отсутствие законного основания для остановки.',
      },
      ht: {
        tag: 'Sispèk Rezonab · Terry / Rodriguez',
        question: 'Ofisye, èske m detni oswa m lib pou m ale? Si m detni, ki krim espesifik ou gen sispèk rezonab mwen te fè?',
        impact: 'Dokimante devan kamera si gen baz legal reyèl pou kanpe a.',
      },
    },
  },
  {
    id: 'acc-1a-recording',
    context: 'questioning',
    scenarios: ['car', 'street', 'home', 'work', 'observer'],
    tag: '1st Amendment · Non-Interfering Recording',
    question:
      'I am standing at a safe, non-interfering distance and openly recording in public. Are you ordering me to stop recording or step back further?',
    impact:
      'Calmly establishes physical non-interference on camera and documents any order to stop lawful public recording without escalating confrontation (Glik v. Cunniffe; Fields v. City of Philadelphia; Nieves v. Bartlett).',
    legal: 'Glik v. Cunniffe, 655 F.3d 78; Fields v. City of Philadelphia, 862 F.3d 353; Nieves v. Bartlett, 587 U.S. 391.',
    i18n: {
      es: {
        tag: '1.ª Enmienda · Grabación Sin Interferencia',
        question: 'Estoy a una distancia segura sin interferir y grabando abiertamente en público. ¿Me ordena dejar de grabar o retroceder más?',
        impact: 'Acredita con calma no interferencia y registra cualquier orden de detener la grabación pública.',
      },
      zh: {
        tag: '第一修正案 · 非干扰公开录像',
        question: '我站在安全、不干扰执法的距离在公共场所公开录像。您是在命令我停止录像，还是让我再往后退一些？',
        impact: '冷静在镜头前确认未妨碍执法，并客观记录是否被要求停止合法公开拍摄。',
      },
      ar: {
        tag: 'التعديل الأول · التصوير العلني دون تدخل',
        question: 'أقف على مسافة آمنة دون تدخل وأصوّر علنًا في مكان عام. هل تأمرني بالتوقف عن التصوير أم بالابتعاد أكثر؟',
        impact: 'يثبت بهدوء عدم التدخل أمام الكاميرا ويوثق أي أمر بوقف التصوير القانوني.',
      },
      fr: {
        tag: '1er Amendement · Enregistrement Sans Entrave',
        question: 'Je me tiens à distance sûre sans gêner et je filme ouvertement en public. M’ordonnez-vous d’arrêter de filmer ou de reculer davantage ?',
        impact: 'Établit calmement la non-interférence à l’image sans escalade.',
      },
      vi: {
        tag: 'Tu Chính Án 1 · Quay Phim Công Khai Không Cản Trở',
        question: 'Tôi đứng ở khoảng cách an toàn, không cản trở và đang quay phim công khai nơi công cộng. Quý vị có ra lệnh ngừng quay hay lùi xa hơn không?',
        impact: 'Khẳng định bình tĩnh việc không cản trở và ghi nhận mọi lệnh cấm quay nơi công cộng.',
      },
      ko: {
        tag: '수정헌법 제1조 · 비간섭 공개 촬영',
        question: '방해되지 않는 안전 거리에서 공공장소 촬영을 공개적으로 진행 중입니다. 촬영 중단을 명령하십니까, 더 뒤로 물러나라는 것입니까?',
        impact: '비간섭을 침착히 입증하고 공적 촬영 중단 명령 여부를 기록합니다.',
      },
      tl: {
        tag: '1st Amendment · Hayagang Pag-record Nang Walang Hadlang',
        question: 'Nakatayo ako sa ligtas na distansyang hindi nakakahadlang at hayagang nagre-record sa publiko. Inuutusan mo ba akong tumigil o umatras pa?',
        impact: 'Mahinahong nagpapakita ng hindi panghihimasok at nagtatala ng utos tungkol sa pag-record.',
      },
      ru: {
        tag: '1-я поправка · Открытая Съёмка Без Вмешательства',
        question: 'Я стою на безопасном расстоянии, не мешаю и открыто снимаю в общественном месте. Вы приказываете прекратить съёмку или отойти дальше?',
        impact: 'Спокойно фиксирует невмешательство и любое требование прекратить законную съёмку.',
      },
      ht: {
        tag: '1ye Amannman · Filme Piblikman San Entèferans',
        question: 'Mwen kanpe a yon distans ki an sekirite san m pa deranje epi m ap filme aklè an piblik. Èske w ap bay lòd pou m sispann filme oswa fè bak pi lwen?',
        impact: 'Etabli ak kalm pa gen okenn entèferans devan kamera san ogmante tansyon.',
      },
    },
  },
  {
    id: 'acc-badge-conduct',
    context: 'questioning',
    scenarios: ['car', 'street', 'home', 'work', 'observer', 'ada'],
    tag: 'Department Policy · Identification & Supervisor',
    question:
      'Under department policy, I am calmly requesting your name, badge number, and a supervisor on scene. Are you refusing to provide your badge number or call a supervisor?',
    impact:
      'Calmly places identification and supervisor requests on the video record pursuant to municipal department policies.',
    legal: 'Municipal General Orders (Identification, Courtesy & De-escalation Duties).',
    i18n: {
      es: {
        tag: 'Política del Departamento · Placa y Supervisor',
        question: 'Según la política del departamento, solicito con calma su nombre, número de placa y un supervisor en el lugar. ¿Se niega a dar su número de placa o llamar a un supervisor?',
        impact: 'Deja constancia en video de la solicitud tranquila de identificación y supervisión.',
      },
      zh: {
        tag: '警局规定 · 姓名警号与主管到场',
        question: '根据部门规定，我冷静请求提供您的姓名、警号并通知主管到场。您是否拒绝提供警号或呼叫主管？',
        impact: '根据市政警务守则，在录像中冷静记录索取警号和主管的请求。',
      },
      ar: {
        tag: 'سياسة الإدارة · رقم الشارة والمشرف',
        question: 'بموجب سياسة الإدارة، أطلب بهدوء اسمك ورقم شارتك وحضور مشرف إلى الموقع. هل ترفض تزويدي برقم الشارة أو استدعاء مشرف؟',
        impact: 'يوثق بهدوء طلب التعريف بالهوية والمشرف وفق الأنظمة المحلية.',
      },
      fr: {
        tag: 'Règlement du Service · Matricule & Superviseur',
        question: 'Selon le règlement, je demande calmement votre nom, numéro de matricule et un superviseur sur place. Refusez-vous de les fournir ?',
        impact: 'Consigne calmement la demande d’identification et de supervision.',
      },
      vi: {
        tag: 'Quy Định Sở · Số Hiệu & Cấp Trên',
        question: 'Theo quy định của sở, tôi bình tĩnh đề nghị biết tên, số hiệu và yêu cầu giám sát viên tới hiện trường. Quý vị có từ chối cung cấp không?',
        impact: 'Ghi nhận yêu cầu danh tính và giám sát viên đúng mực trên video.',
      },
      ko: {
        tag: '경찰 규정 · 배지 번호 및 감독관 요청',
        question: '경찰 규정에 따라 성함, 배지 번호, 현장 감독관 호출을 차분히 요청합니다. 배지 번호 제공이나 감독관 호출을 거부하십니까?',
        impact: '신원 확인 및 감독관 요청 사실을 영상에 차분히 기록합니다.',
      },
      tl: {
        tag: 'Patakaran ng Kagawaran · Badge at Supervisor',
        question: 'Sa ilalim ng patakaran, mahinahon kong hinihingi ang pangalan, badge number mo, at supervisor. Tumanggi ka bang ibigay ito o tumawag ng supervisor?',
        impact: 'Nagdodokumento ng mahinahong paghingi ng pagkakakilanlan at supervisor.',
      },
      ru: {
        tag: 'Регламент · Жетон и Старший Офицер',
        question: 'По регламенту я спокойно прошу назвать имя, номер жетона и вызвать старшего офицера. Вы отказываетесь назвать жетон или вызвать супервайзера?',
        impact: 'Спокойно фиксирует запрос идентификации и руководства на видео.',
      },
      ht: {
        tag: 'Règleman Depatman · Nimewo Badj ak Sipèvizè',
        question: 'Dapre règleman depatman an, mwen mande ak kalm non ou, nimewo badj ou, ak yon sipèvizè sou plas la. Èske w refize bay nimewo badj ou oswa rele sipèvizè?',
        impact: 'Anrejistre ak kalm demand idantifikasyon ak sipèvizè a sou videyo.',
      },
    },
  },
  {
    id: 'acc-4a-warrantless',
    context: 'questioning',
    scenarios: ['car', 'street', 'home', 'work', 'ada'],
    tag: '4th Amendment · Warrantless Search',
    question:
      'I do not consent to any search of my person, vehicle, or unlocked phone. Do you have a judge-signed judicial warrant, or are you searching without my consent?',
    impact:
      'Defeats any later claim of "implied consent" and captures an admitted warrantless search on video for suppression and 4th Amendment civil claims.',
    legal: 'U.S. Const. Amend. IV; Riley v. California, 573 U.S. 373.',
    i18n: {
      es: {
        tag: '4.ª Enmienda · Registro Sin Orden',
        question: 'No consiento ningún registro de mi persona, vehículo o teléfono. ¿Tiene una orden judicial firmada por un juez o está registrando sin mi consentimiento?',
        impact: 'Descarta cualquier alegato futuro de "consentimiento implícito" y documenta la falta de orden.',
      },
      zh: {
        tag: '第四修正案 · 无令状搜查',
        question: '我不同意搜查我的人身、车辆或手机。您是否持有法官签署的司法搜查令，还是在未获我同意的情况下搜查？',
        impact: '防止事后被主张“默示同意”，并在录像中保留无令状搜查记录。',
      },
      ar: {
        tag: 'التعديل الرابع · التفتيش دون أمر قضائي',
        question: 'لا أوافق على تفتيش شخصي أو سيارتي أو هاتفي. هل لديكم أمر قضائي موقّع من قاضٍ أم تفتشون دون موافقتي؟',
        impact: 'يدحض أي ادعاء لاحق بالموافقة الضمنية ويوثق التفتيش دون أمر قضائي.',
      },
      fr: {
        tag: '4e Amendement · Fouille Sans Mandat',
        question: 'Je ne consens à aucune fouille de ma personne, véhicule ou téléphone. Avez-vous un mandat signé par un juge, ou fouillez-vous sans mon consentement ?',
        impact: 'Écarte toute allégation ultérieure de consentement implicite.',
      },
      vi: {
        tag: 'Tu Chính Án 4 · Khám Xét Không Trát',
        question: 'Tôi không đồng ý khám người, xe hay điện thoại. Quý vị có trát tòa do thẩm phán ký không, hay đang khám xét không có sự đồng ý của tôi?',
        impact: 'Bác bỏ lập luận "đồng ý ngầm" sau này và lưu bằng chứng cho tòa.',
      },
      ko: {
        tag: '수정헌법 제4조 · 영장 없는 수색',
        question: '신체, 차량, 휴대폰 수색에 동의하지 않습니다. 판사가 서명한 영장이 있습니까, 아니면 동의 없이 수색하십니까?',
        impact: '추후 묵시적 동의 주장을 배제하고 영장 없는 수색 사실을 영상에 남깁니다.',
      },
      tl: {
        tag: '4th Amendment · Paghalughog Nang Walang Warrant',
        question: 'Hindi ako pumapayag sa paghalughog sa akin, sasakyan, o telepono. Mayroon ka bang judicial warrant na pirmado ng hukom o naghahalughog nang walang pahintulot?',
        impact: 'Pinapawalang-bisa ang hinalang implied consent at itinatala sa video.',
      },
      ru: {
        tag: '4-я поправка · Обыск Без Ордера',
        question: 'Я не разрешаю обыск себя, машины или телефона. У вас есть судебный ордер за подписью судьи, или вы обыскиваете без моего согласия?',
        impact: 'Исключает доводы о «подразумеваемом согласии» и фиксирует отсутствие ордера.',
      },
      ht: {
        tag: '4yèm Amannman · Fouy San Manda',
        question: 'Mwen pa dakò pou fouye m, machin mwen oswa telefòn mwen. Èske w gen yon manda jij siyen oswa w ap fouye san konsantman mwen?',
        impact: 'Anpeche yo di w te dakò epi anrejistre fouy san manda a.',
      },
    },
  },
  {
    id: 'acc-edwards-custody',
    context: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    tag: '5th & 6th Amend. · Edwards One-Time Cutoff',
    question:
      'For the record, I have invoked my 5th Amendment right to remain silent and demanded an attorney. Please cease questioning—I will not answer further questions or sign anything without counsel.',
    impact:
      'Establishes a clear Edwards v. Arizona cutoff on record in one statement. Say or play this once, then STOP TALKING completely so follow-up chatter cannot be argued as re-initiating interrogation (Oregon v. Bradshaw; Berghuis v. Thompkins).',
    legal: 'Edwards v. Arizona, 451 U.S. 477; Oregon v. Bradshaw, 462 U.S. 1039; Berghuis v. Thompkins, 560 U.S. 370.',
    i18n: {
      es: {
        tag: '5.ª y 6.ª Enm. · Corte Único de Edwards',
        question: 'Para que conste, he invocado mi derecho a guardar silencio y exigido un abogado. Detengan el interrogatorio—no responderé más preguntas ni firmaré nada sin abogado.',
        impact: 'Dígalo o reprodúzcalo UNA sola vez y luego DEJE DE HABLAR por completo para evitar que se alegue reinicio del diálogo (Bradshaw / Berghuis).',
      },
      zh: {
        tag: '第5与第6修正案 · Edwards 一次性中止讯问',
        question: '谨此记录在案：我已行使第五修正案沉默权并要求聘请律师。请停止讯问——没有律师在场我不会再回答任何问题或签署任何文件。',
        impact: '用一句话明确触发 Edwards 讯问中止。陈述或播放一次后请立即彻底闭口沉默，防止被主张“重新开启对话”(Bradshaw / Berghuis)。',
      },
      ar: {
        tag: 'التعديلان 5 و6 · بيان Edwards لمرة واحدة',
        question: 'للتوثيق في السجل، تمسكت بحقي في الصمت وطالبت بمحامٍ. يرجى وقف الاستجواب — لن أجيب عن أي أسئلة إضافية ولن أوقّع شيئًا دون محامٍ.',
        impact: 'يُظهر التمسك بحق التوقف عن الاستجواب في بيان واحد؛ قله أو شغّله مرة واحدة ثم توقف عن الكلام تمامًا.',
      },
      fr: {
        tag: '5e & 6e Amend. · Coupure Unique Edwards',
        question: 'Pour le procès-verbal, j’ai invoqué mon droit au silence et exigé un avocat. Veuillez cesser l’interrogatoire—je ne répondrai plus et ne signerai rien sans avocat.',
        impact: 'Énoncez ou jouez cet avis UNE seule fois, puis CESSEZ DE PARLER pour éviter toute reprise présumée (Bradshaw / Berghuis).',
      },
      vi: {
        tag: 'Tu Chính Án 5 & 6 · Chấm Dứt Hỏi Cung Edwards',
        question: 'Xin ghi vào hồ sơ: tôi đã thực hiện quyền im lặng và yêu cầu luật sư. Xin ngừng thẩm vấn—tôi sẽ không trả lời thêm hay ký bất cứ thứ gì khi chưa có luật sư.',
        impact: 'Nói hoặc phát MỘT lần duy nhất rồi NGỪNG NÓI hoàn toàn để không bị coi là tự mở lại cuộc hỏi cung (Bradshaw / Berghuis).',
      },
      ko: {
        tag: '수정헌법 5·6조 · Edwards 1회 심문 중단 선언',
        question: '기록상 밝힙니다. 저는 수정헌법 제5조 묵비권을 행사하고 변호인을 요구했습니다. 심문을 중단해 주세요—변호인 없이 추가 질문에 답하거나 서명하지 않겠습니다.',
        impact: '이 문장을 한 번만 말하거나 재생한 뒤 즉시 완전히 침묵을 지키세요. 추가 대화는 묵비권 포기로 해석될 수 있습니다.',
      },
      tl: {
        tag: '5th & 6th Amend. · Isang Beses na Pagputol (Edwards)',
        question: 'Para sa rekord, ginagamit ko ang 5th Amendment na pananahimik at humihingi ng abogado. Itigil ang pagtatanong—hindi ako sasagot o pipirma nang walang abogado.',
        impact: 'Sabihin o i-play nang ISANG beses lamang, pagkatapos ay TUMAHIMIK upang hindi maituring na binuksan muli ang usapan.',
      },
      ru: {
        tag: '5-я и 6-я поправки · Однократное Заявление Edwards',
        question: 'Для протокола: я заявил о праве хранить молчание и потребовал адвоката. Прекратите допрос — без адвоката я не буду отвечать или что-либо подписывать.',
        impact: 'Произнесите или воспроизведите ОДИН раз, затем ПОЛНОСТЬЮ ЗАМОЛЧИТЕ, чтобы разговор не сочли возобновлённым (Bradshaw / Berghuis).',
      },
      ht: {
        tag: '5yèm & 6yèm Amannman · Deklarasyon Edwards Yon Sèl Fwa',
        question: 'Pou dosye a, mwen deklare dwa silans mwen epi mwen mande yon avoka. Tanpri sispann kesyonman—mwen pap reponn lòt kesyon ni siyen anyen san avoka.',
        impact: 'Di oswa jwe l YON sèl fwa, apre sa SISPANN PALE nèt pou yo pa di ou rekòmanse pale.',
      },
    },
  },
  {
    id: 'acc-force-deescalate',
    context: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    tag: 'Excessive Force & ADA · Graham / Title II',
    question:
      'My hands are empty and visible, I am not resisting, and I am calm. Please refrain from physical force and provide a qualified interpreter or medical aid as needed.',
    impact:
      'Places calm non-resistance and accommodation needs on record without inviting an argument (Graham v. Connor; ADA Title II).',
    legal: 'Graham v. Connor, 490 U.S. 386; ADA Title II (28 C.F.R. § 35.160).',
    i18n: {
      es: {
        tag: 'Fuerza y ADA · Graham / Título II',
        question: 'Mis manos están vacías y visibles, no opongo resistencia y estoy tranquilo. Por favor evite el uso de fuerza física y proporcione un intérprete calificado o atención médica si es necesario.',
        impact: 'Deja constancia de calma, no resistencia y necesidad de adaptación sin discutir.',
      },
      zh: {
        tag: '武力限度与 ADA · Graham / 第二章',
        question: '我双手空空且清晰可见，没有反抗且保持冷静。请勿使用肢体武力，并按需提供合格口译员或医疗救助。',
        impact: '在录像中冷静记录配合姿态与无障碍/医疗需求，不引发争执。',
      },
      ar: {
        tag: 'استخدام القوة وADA · Graham',
        question: 'يداي فارغتان وظاهرتان، ولا أقاوم، وأنا هادئ. يرجى الامتناع عن استخدام القوة الجسدية وتوفير مترجم مؤهل أو مساعدة طبية عند الحاجة.',
        impact: 'يثبت الهدوء وعدم المقاومة والاحتياجات الطبية أو اللغوية دون جدال.',
      },
      fr: {
        tag: 'Force & ADA · Graham / Titre II',
        question: 'Mes mains sont vides et visibles, je ne résiste pas et je suis calme. Veuillez vous abstenir de force physique et fournir un interprète qualifié ou des soins si besoin.',
        impact: 'Consigne la non-résistance et les besoins d’aménagement sans confrontation.',
      },
      vi: {
        tag: 'Vũ Lực & ADA · Graham / Chương II',
        question: 'Hai tay tôi trống và dễ thấy, tôi không chống đối và đang bình tĩnh. Xin đừng dùng vũ lực và hãy cung cấp thông dịch viên đủ chuẩn hoặc hỗ trợ y tế nếu cần.',
        impact: 'Ghi nhận thái độ hợp tác bình tĩnh và nhu cầu hỗ trợ mà không tranh cãi.',
      },
      ko: {
        tag: '과잉 무력 및 ADA · Graham / Title II',
        question: '양손이 비어 있고 잘 보이며 저항하지 않고 침착합니다. 물리력 사용을 자제하시고 필요 시 공인 통역사나 의료 지원을 제공해 주세요.',
        impact: '논쟁 없이 비저항 상태와 편의·의료 요청을 기록으로 남깁니다.',
      },
      tl: {
        tag: 'Labis na Puwersa at ADA · Graham / Title II',
        question: 'Walang laman at nakikita ang mga kamay ko, hindi ako lumalaban, at kalmado ako. Huwag gumamit ng pisikal na puwersa at magbigay ng interpreter o tulong medikal kung kailangan.',
        impact: 'Nagtatala ng payapang kooperasyon at pangangailangan sa akomodasyon nang walang pagtatalo.',
      },
      ru: {
        tag: 'Применение Силы и ADA · Graham / Раздел II',
        question: 'Мои руки пусты и видны, я не сопротивляюсь и спокоен. Воздержитесь от физической силы и предоставьте переводчика или медицинскую помощь при необходимости.',
        impact: 'Спокойно фиксирует отсутствие сопротивления и потребность в помощи без спора.',
      },
      ht: {
        tag: 'Fòs Eksesif ak ADA · Graham / Tit II',
        question: 'Men m vid e vizib, mwen pa reziste, epi mwen kalm. Tanpri pa sèvi ak fòs fizik epi bay yon entèprèt kalifye oswa swen medikal si sa nesesè.',
        impact: 'Mete nan dosye a ke ou kalm san rezistans epi bezwen akomodasyon san diskisyon.',
      },
    },
  },
  {
    id: 'acc-custody-badge',
    context: 'detained',
    scenarios: ['car', 'street', 'home', 'work'],
    tag: 'Custody Record · Identification & No Waivers',
    question:
      'For the record, please state your name and badge number. I am not signing any waiver, statement, or voluntary departure form without my attorney reviewing it first.',
    impact:
      'Requests officer identification and records refusal to sign waivers without debating release conditions. State once, then remain silent (Moran v. Burbine).',
    legal: 'Moran v. Burbine, 475 U.S. 412; Department Custody & Identification Orders.',
    i18n: {
      es: {
        tag: 'Registro en Custodia · Placa y Sin Renuncias',
        question: 'Para que conste, indique su nombre y número de placa. No firmaré ninguna renuncia, declaración ni salida voluntaria sin que mi abogado la revise primero.',
        impact: 'Solicita identificación y registra el rechazo a firmar sin debatir condiciones de liberación. Diga una vez y guarde silencio.',
      },
      zh: {
        tag: '羁押记录 · 姓名警号与拒签文件',
        question: '谨此记录：请说明您的姓名与警号。未经我的律师先行审阅，我不会签署任何放弃书、陈述书或自愿离境表格。',
        impact: '记录警员身份请求与拒签声明，不争论释放条件；陈述一次后保持沉默。',
      },
      ar: {
        tag: 'سجل الاحتجاز · الهوية ورفض التوقيع',
        question: 'للتوثيق، يرجى ذكر اسمك ورقم شارتك. لن أوقّع على أي تنازل أو إقرار أو مغادرة طوعية دون مراجعة محاميّ أولًا.',
        impact: 'يوثق طلب هوية الضابط ورفض التوقيع دون جدال، ثم التزم الصمت.',
      },
      fr: {
        tag: 'Registre de Détention · Matricule & Refus de Signature',
        question: 'Pour le dossier, veuillez indiquer votre nom et matricule. Je ne signe aucune renonciation, déclaration ou départ volontaire sans examen préalable de mon avocat.',
        impact: 'Consigne l’identification et le refus de signer sans débattre ; gardez ensuite le silence.',
      },
      vi: {
        tag: 'Hồ Sơ Tạm Giữ · Số Hiệu & Không Ký Giấy',
        question: 'Xin ghi vào hồ sơ tên và số hiệu của quý vị. Tôi không ký bất kỳ giấy từ bỏ quyền, lời khai hay tự nguyện rời đi nào khi chưa có luật sư xem trước.',
        impact: 'Yêu cầu danh tính và ghi nhận từ chối ký mà không tranh luận điều kiện thả; nói một lần rồi im lặng.',
      },
      ko: {
        tag: '구금 기록 · 배지 번호 및 서명 거부',
        question: '기록을 위해 성함과 배지 번호를 밝혀주세요. 변호인의 사전 검토 없이는 어떠한 권리 포기서, 진술서, 자진 출국서에도 서명하지 않겠습니다.',
        impact: '경찰관 신원 요청 및 서명 거부를 한 번만 밝힌 뒤 침묵을 유지합니다.',
      },
      tl: {
        tag: 'Rekord sa Kustodiya · Badge at Walang Pirma',
        question: 'Para sa rekord, pakisabi ang pangalan at badge number mo. Hindi ako pipirma sa anumang waiver, salaysay, o voluntary departure nang hindi muna sinusuri ng abogado ko.',
        impact: 'Naghihingi ng badge at nagtatala ng pagtangging pumirma nang hindi nakikipagtalo.',
      },
      ru: {
        tag: 'Протокол Задержания · Жетон и Отказ от Подписи',
        question: 'Для протокола назовите имя и номер жетона. Я не подпишу ни отказ от прав, ни заявление, ни добровольный выезд без предварительной проверки адвокатом.',
        impact: 'Фиксирует запрос данных сотрудника и отказ подписывать документы без спора.',
      },
      ht: {
        tag: 'Dosye Detansyon · Badj ak Refi Siyati',
        question: 'Pou dosye a, tanpri di non ou ak nimewo badj ou. Mwen pap siyen okenn renonse, deklarasyon oswa depa volontè san avoka mwen pa revize l anvan.',
        impact: 'Mande idantifikasyon ofisye a epi anrejistre refi pou siyen san diskisyon; apre sa rete an silans.',
      },
    },
  },
  {
    id: 'acc-consular-interpreter',
    context: 'detained',
    onlyModes: ['immigrant_rights'],
    scenarios: ['car', 'street', 'home', 'work'],
    tag: 'Consular Access & Interpreter · VCCR Art. 36',
    question:
      'Under Vienna Convention Article 36 and federal regulations, I am requesting immediate notification and access to my country’s consulate or diplomatic representative, my immigration lawyer, and a qualified interpreter in my language before any interview or paperwork.',
    impact:
      'Creates a clear record demanding consular notification, immigration counsel, and qualified translation before any stipulated removal or waiver can be claimed.',
    legal: 'Vienna Convention Art. 36; 8 C.F.R. § 236.1(e); 8 U.S.C. § 1362.',
    i18n: {
      es: {
        tag: 'Acceso Consular e Intérprete · Art. 36',
        question: 'Según el Artículo 36 de la Convención de Viena y normas federales, solicito notificación y acceso inmediato a mi consulado o representante diplomático, mi abogado de inmigración y un intérprete calificado antes de cualquier entrevista o papel.',
        impact: 'Deja constancia de la solicitud consular, abogado e intérprete antes de firmar documentos.',
      },
      zh: {
        tag: '领事与口译权利 · 维也纳公约第36条',
        question: '根据《维也纳领事关系公约》第36条及联邦规定，在任何面谈或签字之前，我要求立即通知并联系本国领事馆或外交代表、我的移民律师及合格口译员。',
        impact: '在签署自愿离境或放弃文件前，明确记录领事通知、律师和合格口译员请求。',
      },
      ar: {
        tag: 'التواصل القنصلي والمترجم · المادة 36',
        question: 'بموجب المادة 36 من اتفاقية فيينا واللوائح الفيدرالية، أطلب الإخطار والاتصال الفوري بقنصلية بلدي أو ممثلي الدبلوماسي ومحامي الهجرة ومترجم مؤهل بلغتي قبل أي مقابلة أو أوراق.',
        impact: 'يوثق طلب الإخطار القنصلي والمحامي والمترجم قبل توقيع أي تنازل.',
      },
      fr: {
        tag: 'Accès Consulaire & Interprète · Art. 36',
        question: 'En vertu de l’article 36 de la Convention de Vienne, je demande la notification et l’accès immédiat à mon consulat ou représentant diplomatique, mon avocat et un interprète qualifié avant tout entretien ou document.',
        impact: 'Consigne la demande consulaire, d’avocat et d’interprète avant toute renonciation.',
      },
      vi: {
        tag: 'Lãnh Sự & Thông Dịch Viên · Điều 36',
        question: 'Theo Điều 36 Công ước Viên và quy định liên bang, tôi yêu cầu thông báo và liên hệ ngay với lãnh sự quán hoặc đại diện ngoại giao, luật sư di trú và thông dịch viên đủ chuẩn trước mọi buổi hỏi hay giấy tờ.',
        impact: 'Ghi nhận yêu cầu liên hệ lãnh sự, luật sư và thông dịch viên trước khi ký giấy.',
      },
      ko: {
        tag: '영사 접견 및 통역 · 비엔나 협약 제36조',
        question: '비엔나 협약 제36조 및 연방 규정에 따라 면담이나 서류 작성 전에 자국 영사관 또는 외교 대표 통지·접견, 이민 변호사 및 공인 통역사를 즉시 요청합니다.',
        impact: '서명이나 권리 포기 전에 영사 통지, 변호사 및 통역사 요청을 기록으로 남깁니다.',
      },
      tl: {
        tag: 'Konsulado at Interpreter · Art. 36',
        question: 'Sa ilalim ng Vienna Convention Art. 36 at pederal na tuntunin, hinihiling ko ang agarang abiso at pagkontak sa aking konsulado o diplomat, immigration lawyer, at interpreter bago ang anumang panayam o papeles.',
        impact: 'Nagtatala ng kahilingan sa konsulado, abogado, at interpreter bago pumirma.',
      },
      ru: {
        tag: 'Консульство и Переводчик · Ст. 36',
        question: 'По статье 36 Венской конвенции и федеральным правилам требую немедленного уведомления и связи с консульством или диппредставителем моей страны, иммиграционным адвокатом и переводчиком до любого опроса и документов.',
        impact: 'Фиксирует требование консульского уведомления, адвоката и переводчика до подписи отказов.',
      },
      ht: {
        tag: 'Konsila ak Entèprèt · Atik 36',
        question: 'Dapre Atik 36 Konvansyon Vyèn ak règ federal yo, mwen mande avètisman ak aksè imedya ak konsila oswa reprezantan diplomatik mwen, avoka imigrasyon mwen ak yon entèprèt kalifye anvan nenpòt entèvyou oswa papye.',
        impact: 'Anrejistre demand konsila, avoka ak entèprèt anvan nenpòt siyati.',
      },
    },
  },
];

export const QUICK_PHRASE_ITEMS: QuickPhraseItem[] = [
  {
    id: 'qp-imm-consulate',
    onlyModes: ['immigrant_rights'],
    en: 'Please notify my country’s consulate or diplomatic representative and contact my immigration lawyer.',
    i18n: {
      es: 'Por favor notifique a mi consulado o representante diplomático y contacte a mi abogado de inmigración.',
      zh: '请通知我国领事馆或外交代表并联系我的移民律师。',
      ar: 'يرجى إخطار قنصلية بلدي أو ممثلي الدبلوماسي والاتصال بمحامي الهجرة الخاص بي.',
      fr: 'Veuillez prévenir mon consulat ou représentant diplomatique et contacter mon avocat.',
      vi: 'Xin thông báo cho lãnh sự quán hoặc đại diện ngoại giao của nước tôi và gọi luật sư di trú.',
      ko: '자국 영사관 또는 외교 대표에게 알리고 제 이민 변호사에게 연락해 주세요.',
      tl: 'Pakiabiso ang konsulado o diplomatiko ng bansa ko at kontakin ang aking immigration lawyer.',
      ru: 'Уведомите консульство или диппредставителя моей страны и свяжитесь с моим адвокатом.',
      ht: 'Tanpri avèti konsila oswa reprezantan diplomatik peyi mwen epi kontakte avoka imigrasyon mwen.',
    },
  },
  {
    id: 'qp-imm-interpreter',
    onlyModes: ['immigrant_rights'],
    en: 'I require a qualified interpreter in my primary language before any questions or forms.',
    i18n: {
      es: 'Requiero un intérprete calificado en mi idioma antes de responder preguntas o firmar formularios.',
      zh: '在回答问题或签署任何表格之前，我需要母语合格口译员。',
      ar: 'أحتاج إلى مترجم مؤهل بلغتي الأساسية قبل أي أسئلة أو نماذج.',
      fr: 'J’exige un interprète qualifié dans ma langue avant toute question ou document.',
      vi: 'Tôi yêu cầu thông dịch viên đủ chuẩn bằng ngôn ngữ của mình trước khi trả lời hay ký giấy.',
      ko: '질문에 답하거나 서식을 작성하기 전에 모국어 공인 통역사를 요청합니다.',
      tl: 'Kailangan ko ng kwalipikadong interpreter sa aking wika bago magtanong o pumirma.',
      ru: 'Мне требуется квалифицированный переводчик на родной язык до любых вопросов и бланков.',
      ht: 'Mwen bezwen yon entèprèt kalifye nan lang mwen anvan nenpòt kesyon oswa fòm.',
    },
  },
  {
    id: 'qp-detained',
    en: 'Am I being detained, or am I free to leave?',
    i18n: {
      es: '¿Estoy detenido o soy libre de irme?',
      zh: '我是否被拘留，还是可以离开？',
      ar: 'هل أنا محتجز أم حر في المغادرة؟',
      fr: 'Suis-je détenu ou libre de partir ?',
      vi: 'Tôi có bị giữ hay được rời đi?',
      ko: '구금 중입니까, 가도 됩니까?',
      tl: 'Nakadetine ba ako o malayang umalis?',
      ru: 'Я задержан или могу уйти?',
      ht: 'Èske m detni oswa m lib pou m ale?',
    },
  },
  {
    id: 'qp-silence',
    en: 'I am choosing to remain silent and exercise my 5th Amendment rights.',
    i18n: {
      es: 'Elijo guardar silencio y ejercer mis derechos de la 5.ª Enmienda.',
      zh: '我选择保持沉默并行使第五修正案权利。',
      ar: 'أختار الصمت وممارسة حقوقي وفق التعديل الخامس.',
      fr: 'Je choisis de garder le silence (5e Amendement).',
      vi: 'Tôi chọn giữ im lặng theo Tu chính án thứ 5.',
      ko: '수정헌법 제5조에 따라 묵비권을 행사합니다.',
      tl: 'Pinipili kong manahimik sa ilalim ng 5th Amendment.',
      ru: 'Я храню молчание и пользуюсь 5-й поправкой.',
      ht: 'Mwen chwazi rete an silans dapre 5yèm Amannman.',
    },
  },
  {
    id: 'qp-no-search',
    en: 'I do not consent to any searches of my person, vehicle, or phone.',
    i18n: {
      es: 'No consiento ningún registro de mi persona, vehículo o teléfono.',
      zh: '我不同意搜查我的人身、车辆或手机。',
      ar: 'لا أوافق على تفتيش شخصي أو سيارتي أو هاتفي.',
      fr: 'Je ne consens à aucune fouille de ma personne, véhicule ou téléphone.',
      vi: 'Tôi không đồng ý khám người, xe hay điện thoại.',
      ko: '신체, 차량, 휴대폰 수색에 동의하지 않습니다.',
      tl: 'Hindi ako pumapayag sa paghalughog sa akin, sasakyan, o telepono.',
      ru: 'Я не согласен на обыск себя, машины или телефона.',
      ht: 'Mwen pa dakò pou fouye m, machin mwen ni telefòn mwen.',
    },
  },
  {
    id: 'qp-counsel',
    en: 'I want an attorney and, if needed, a qualified interpreter before any discussion.',
    i18n: {
      es: 'Quiero un abogado y, de ser necesario, un intérprete calificado antes de hablar.',
      zh: '在任何交谈前我要求律师，如有需要并要求合格口译员。',
      ar: 'أطلب محاميًا ومترجمًا مؤهلًا عند الحاجة قبل أي نقاش.',
      fr: 'Je demande un avocat et un interprète qualifié si besoin avant toute discussion.',
      vi: 'Tôi yêu cầu luật sư và thông dịch viên đủ chuẩn nếu cần trước khi trao đổi.',
      ko: '대화 전에 변호사와 필요 시 공인 통역사를 요청합니다.',
      tl: 'Gusto ko ng abogado at kwalipikadong interpreter kung kailangan bago mag-usap.',
      ru: 'Требую адвоката и при необходимости переводчика до любого разговора.',
      ht: 'Mwen mande yon avoka ak yon entèprèt kalifye si sa nesesè anvan nenpòt diskisyon.',
    },
  },
  {
    id: 'qp-hands',
    en: 'My hands are visible and I am cooperating peacefully.',
    i18n: {
      es: 'Mis manos están visibles y coopero pacíficamente.',
      zh: '我的双手可见，我正在和平配合。',
      ar: 'يداي ظاهرتان وأتعاون بسلام.',
      fr: 'Mes mains sont visibles et je coopère pacifiquement.',
      vi: 'Hai tay tôi để rõ và tôi đang hợp tác ôn hòa.',
      ko: '양손이 보이며 평화롭게 협조하고 있습니다.',
      tl: 'Nakikita ang mga kamay ko at payapa akong nakikipagtulungan.',
      ru: 'Мои руки видны, я веду себя мирно.',
      ht: 'Men m vizib epi m ap kolabore ak lapè.',
    },
  },
  {
    id: 'qp-notepad',
    en: 'Please write on your own notepad and show me.',
    i18n: {
      es: 'Por favor escriba en su propia libreta y muéstremelo.',
      zh: '请写在您自己的记事本上展示给我看。',
      ar: 'يرجى الكتابة على دفترك الخاص وإظهاره لي.',
      fr: 'Veuillez écrire sur votre propre bloc-notes et me le montrer.',
      vi: 'Xin viết lên sổ tay riêng của bạn và đưa cho tôi xem.',
      ko: '본인의 메모장에 적어서 저에게 보여주세요.',
      tl: 'Pakisulat sa sarili mong notepad at ipakita sa akin.',
      ru: 'Пожалуйста, напишите в своём блокноте и покажите мне.',
      ht: 'Tanpri ekri sou pwòp papye ou epi montre mwen.',
    },
  },
  {
    id: 'qp-sensory',
    en: 'I have a communication or sensory disability. Please lower flashlights and speak slowly.',
    i18n: {
      es: 'Tengo una discapacidad sensorial o de comunicación. Baje las luces y hable despacio.',
      zh: '我有感官或沟通障碍，请调暗手电筒并放慢语速。',
      ar: 'لدي حالة حسية أو تواصلية. يرجى خفض الإضاءة والتحدث ببطء.',
      fr: 'J’ai un trouble sensoriel ou de communication. Baissez la lampe et parlez lentement.',
      vi: 'Tôi có khó khăn cảm giác hoặc giao tiếp. Xin hạ đèn pin và nói chậm.',
      ko: '감각 또는 의사소통 장애가 있습니다. 손전등을 낮추고 천천히 말씀해 주세요.',
      tl: 'May sensory o communication disability ako. Pakibaba ang ilaw at magsalita nang dahan-dahan.',
      ru: 'У меня сенсорные или речевые особенности. Опустите фонарь и говорите медленнее.',
      ht: 'Mwen gen yon andikap sansoryèl oswa kominikasyon. Tanpri bese flach la epi pale dousman.',
    },
  },
];

export const QUICK_PHRASES: string[] = QUICK_PHRASE_ITEMS.map((item) => item.en);
