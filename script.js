import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    signInAnonymously,
    signInWithCustomToken,
    onAuthStateChanged, 
    signOut 
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { 
    getFirestore, 
    doc, 
    getDoc, 
    setDoc 
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// إعداد ألوان Tailwind المخصصة
if (window.tailwind) {
    window.tailwind.config = {
        darkMode: 'class',
        theme: {
            extend: {
                fontFamily: {
                    sans: ['Cairo', 'Tajawal', 'sans-serif'],
                },
                colors: {
                    bayan: {
                        navy: '#0F2544',
                        blue: '#1E40AF',
                        royal: '#1D4ED8',
                        gold: '#D97706',
                        goldLight: '#F59E0B',
                        goldPale: '#FEF3C7',
                        cream: '#FDFBF7'
                    }
                }
            }
        }
    };
}

// تهيئة Firebase
let app = null, auth = null, db = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'albayan-school-app';
try {
    const rawConfig = typeof __firebase_config !== 'undefined' ? __firebase_config : null;
    const firebaseConfig = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig;
    if (firebaseConfig && firebaseConfig.apiKey) {
        app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getFirestore(app);
    }
} catch (initErr) {
    console.warn("Firebase config unavailable, running in resilient local/demo mode:", initErr);
    app = null; auth = null; db = null;
}

// الحالة العامة للتطبيق
window.state = {
    user: null,
    isDemoMode: false,
    lang: 'ar',
    activeSection: 'dashboard',
    selectedClassId: 'all',
    authMode: 'login',
    data: null,
    charts: {}
};

// قاموس الترجمة (العربية <-> الإنجليزية البريطانية UK)
const I18N = {
    ar: {
        appName: 'البيان',
        appSub: 'إدارة الفصول الذكية',
        platformTitle: 'منصة البيان التعليمية',
        platformSub: 'Al Bayan Arabic School • نظام إدارة الفصول والطلاب',
        loginTab: 'تسجيل الدخول',
        registerTab: 'حساب معلم جديد',
        loginBtn: 'دخول إلى المنصة',
        registerBtn: 'إنشاء حساب معلم جديد',
        allClasses: 'جميع الفصول',
        langSwitchLabel: 'EN (UK)',
        sections: {
            dashboard: ['لوحة التحكم', 'ملخص الإحصائيات والحضور والاختبارات'],
            classes: ['الفصول الدراسية', 'إدارة الفصول والمراحل والمواد'],
            students: ['الطلاب', 'قوائم الطلاب وملفاتهم والتواصل مع أولياء الأمور'],
            attendance: ['الغياب والحضور', 'تسجيل الحضور اليومي وتنبيهات الغياب'],
            grades: ['الدرجات والاختبارات', 'رصد درجات الاختبارات وحساب التقديرات تلقائياً'],
            homework: ['الواجبات المنزلية', 'متابعة تسليم الواجبات ونسب الإنجاز'],
            behavior: ['السلوك والنقاط', 'تعزيز السلوك الإيجابي ورصد الملاحظات'],
            leaderboard: ['لوحة الشرف', 'أوائل الطلاب المتفوقين دراسياً وسلوكياً'],
            schedule: ['الجدول والتقويم', 'جدول الحصص الأسبوعي والتقويم الشهري'],
            lessons: ['تحضير الدروس', 'إعداد خطط الدروس والأهداف والوسائل'],
            questions: ['بنك الأسئلة', 'إدارة الأسئلة وتوليد أوراق اختبارات للطباعة'],
            reports: ['تقرير الطالب', 'تقارير الأداء الشاملة ومشاركتها عبر واتساب و PDF'],
            announcements: ['الإعلانات', 'إرسال التنبيهات والإعلانات لأولياء الأمور'],
            settings: ['الإعدادات والتصدير', 'بيانات المعلم، سلم التقديرات، وتصدير Excel']
        },
        gradesLabel: {
            excellent: 'ممتاز',
            veryGood: 'جيد جداً',
            good: 'جيد',
            pass: 'مقبول',
            weak: 'ضعيف',
            ungraded: 'لم يُرصد'
        },
        stats: {
            classesCount: 'عدد الفصول',
            activeClasses: 'فصول نشطة',
            totalStudents: 'إجمالي الطلاب',
            registeredSys: 'مسجلون في النظام',
            attRate: 'نسبة الحضور',
            overdueHw: 'واجبات غير مسلمة (متأخرة)',
            needsFollowup: 'تحتاج متابعة',
            attChartTitle: 'مؤشر نسبة الحضور خلال آخر 4 أسابيع',
            attChartSub: 'تحليل أسبوعي لالتزام الطلاب بالحضور',
            last28Days: 'آخر 28 يوماً',
            classAvgTitle: 'متوسط درجات الفصول',
            classAvgSub: 'الأداء الأكاديمي العام لكل فصل',
            viewGradesBtn: 'عرض سجل الدرجات',
            upcomingExams: 'أقرب الاختبارات القادمة',
            noUpcomingExams: 'لا توجد اختبارات قادمة مجدولة حالياً.',
            absenceAlerts: 'تنبيهات تجاوز الغياب (أكثر من 3 أيام)',
            noAbsenceAlerts: 'ممتاز! لا يوجد طلاب تجاوزوا 3 أيام غياب.',
            daysAbsent: 'أيام غياب',
            weeks: ['الأسبوع الأول', 'الأسبوع الثاني', 'الأسبوع الثالث', 'الأسبوع الرابع']
        }
    },
    'en-GB': {
        appName: 'Al Bayan',
        appSub: 'Smart Class Management',
        platformTitle: 'Al Bayan Educational Platform',
        platformSub: 'Al Bayan Arabic School • Bradford • Class & Pupil Management',
        loginTab: 'Sign In',
        registerTab: 'New Teacher Account',
        loginBtn: 'Sign In to Platform',
        registerBtn: 'Create Teacher Account',
        allClasses: 'All Classes',
        langSwitchLabel: 'العربية',
        sections: {
            dashboard: ['Dashboard', 'Overview of attendance, grades, and upcoming assessments'],
            classes: ['Classes', 'Manage classes, year groups, and subjects'],
            students: ['Pupils', 'Class rosters, profiles, and parent contact details'],
            attendance: ['Attendance & Absence', 'Daily register and automated absence alerts'],
            grades: ['Marks & Assessments', 'Record assessment marks with automatic grading'],
            homework: ['Homework', 'Track homework submissions and completion rates'],
            behavior: ['Behaviour & House Points', 'Award positive points and log behaviour notes'],
            leaderboard: ['Honour Roll', 'Top achieving pupils by marks and behaviour points'],
            schedule: ['Timetable & Calendar', 'Weekly teaching timetable and term calendar'],
            lessons: ['Lesson Planning', 'Create structured lesson plans, objectives, and resources'],
            questions: ['Question Bank', 'Manage questions and generate printable test papers'],
            reports: ['Pupil Report', 'Comprehensive progress reports via WhatsApp & PDF'],
            announcements: ['Announcements', 'Broadcast notices to parents and classes'],
            settings: ['Settings & Export', 'Teacher profile, grade boundaries, and Excel export']
        },
        gradesLabel: {
            excellent: 'Distinction',
            veryGood: 'Merit',
            good: 'Good',
            pass: 'Pass',
            weak: 'Needs Support',
            ungraded: 'Unmarked'
        },
        stats: {
            classesCount: 'Total Classes',
            activeClasses: 'Active classes',
            totalStudents: 'Total Pupils',
            registeredSys: 'Enrolled in system',
            attRate: 'Attendance Rate',
            overdueHw: 'Overdue Homework',
            needsFollowup: 'Requires follow-up',
            attChartTitle: 'Attendance Trend (Last 4 Weeks)',
            attChartSub: 'Weekly pupil attendance punctuality analysis',
            last28Days: 'Last 28 Days',
            classAvgTitle: 'Class Average Marks',
            classAvgSub: 'Overall academic performance per class',
            viewGradesBtn: 'View Markbook',
            upcomingExams: 'Upcoming Assessments',
            noUpcomingExams: 'No upcoming assessments scheduled.',
            absenceAlerts: 'Absence Alerts (Over 3 Days Absent)',
            noAbsenceAlerts: 'Splendid! No pupils have exceeded 3 days of absence.',
            daysAbsent: 'days absent',
            weeks: ['Week 1', 'Week 2', 'Week 3', 'Week 4']
        }
    }
};

window.t = function() {
    return I18N[state.lang] || I18N.ar;
};

window.toggleLanguage = function() {
    state.lang = state.lang === 'ar' ? 'en-GB' : 'ar';
    applyLanguageDirection();
    if (state.user) {
        updateGlobalClassSelect();
        renderSidebar();
        navigateTo(state.activeSection);
    }
};

function applyLanguageDirection() {
    const isAr = state.lang === 'ar';
    const html = document.documentElement;
    html.setAttribute('lang', isAr ? 'ar' : 'en-GB');
    html.setAttribute('dir', isAr ? 'rtl' : 'ltr');

    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        if (isAr) {
            sidebar.classList.remove('left-0', '-translate-x-full');
            sidebar.classList.add('right-0', 'translate-x-full');
        } else {
            sidebar.classList.remove('right-0', 'translate-x-full');
            sidebar.classList.add('left-0', '-translate-x-full');
        }
    }

    const tr = t();
    const langLabel = document.getElementById('lang-toggle-label');
    if (langLabel) langLabel.textContent = tr.langSwitchLabel;

    const authTitle = document.querySelector('#auth-screen h1');
    const authSub = document.querySelector('#auth-screen p.text-amber-300');
    const tabLogin = document.getElementById('tab-login');
    const tabReg = document.getElementById('tab-register');
    if (authTitle) authTitle.textContent = tr.platformTitle;
    if (authSub) authSub.textContent = tr.platformSub;
    if (tabLogin) tabLogin.textContent = tr.loginTab;
    if (tabReg) tabReg.textContent = tr.registerTab;
}

const SECTION_ICONS = [
    { id: 'dashboard', icon: 'layout-dashboard' },
    { id: 'classes', icon: 'school' },
    { id: 'students', icon: 'users' },
    { id: 'attendance', icon: 'calendar-check' },
    { id: 'grades', icon: 'award' },
    { id: 'homework', icon: 'clipboard-list' },
    { id: 'behavior', icon: 'star' },
    { id: 'leaderboard', icon: 'trophy' },
    { id: 'schedule', icon: 'calendar-days' },
    { id: 'lessons', icon: 'book-open-check' },
    { id: 'questions', icon: 'help-circle' },
    { id: 'reports', icon: 'file-bar-chart' },
    { id: 'announcements', icon: 'megaphone' },
    { id: 'settings', icon: 'settings' }
];

// ==========================================
// توليد البيانات الافتراضية (الصف الأول والصف الثاني)
// ==========================================
function createSeedData(teacherName = 'أ. عبدالرحمن المنصور', email = 'teacher@albayan.edu') {
    const today = new Date();
    const fmtDate = (d) => d.toISOString().split('T')[0];
    const addDays = (days) => {
        const d = new Date(today);
        d.setDate(d.getDate() + days);
        return fmtDate(d);
    };

    const classes = [
        { id: 'cls_1', name: 'الصف الأول', stage: 'المرحلة الابتدائية', subject: 'اللغة العربية' },
        { id: 'cls_2', name: 'الصف الثاني', stage: 'المرحلة الابتدائية', subject: 'اللغة العربية والتربية الإسلامية' }
    ];

    const arabicNames = [
        ['يوسف أحمد العمري', 'سارة خالد القحطاني', 'عمر محمد الزهراني', 'مريم عبدالله الغامدي', 'إبراهيم طارق الشهري', 'نورة سعد الدوسري', 'حمزة علي المالكي', 'ليان فهد العتيبي', 'زيد ناصر الحربي', 'جنى سلطان المطيري'],
        ['أنس ماجد السبيعي', 'تالا بندر الرشيدي', 'بلال عادل العنزي', 'دانة وليد الشمري', 'معاذ فيصل البقمي', 'رغد تركي السهلي', 'صهيب ياسر الجهني', 'شهد راشد البلوي', 'عمار سامي الحازمي', 'لمى هاني الثبيتي']
    ];

    const students = [];
    classes.forEach((cls, cIdx) => {
        arabicNames[cIdx].forEach((name, sIdx) => {
            students.push({
                id: `std_${cIdx + 1}_${sIdx + 1}`,
                classId: cls.id,
                name: name,
                parentPhone: `447700900${cIdx}${sIdx}${sIdx}`,
                avatar: '',
                notes: sIdx % 3 === 0 ? 'طالب متميز ومشارك بفعالية في الحصة.' : (sIdx === 7 ? 'يحتاج إلى متابعة مستمرة في الواجبات.' : 'مستوى جيد جداً ومنضبط.')
            });
        });
    });

    const attendance = {};
    for (let i = 27; i >= 0; i--) {
        const dateStr = addDays(-i);
        const dayOfWeek = new Date(dateStr).getDay();
        if (dayOfWeek === 5 || dayOfWeek === 6) continue;
        attendance[dateStr] = {};
        students.forEach((st, idx) => {
            if (idx === 2 || idx === 14) {
                attendance[dateStr][st.id] = (i % 4 === 0) ? 'absent' : 'present';
            } else if (idx % 6 === 0 && i % 7 === 0) {
                attendance[dateStr][st.id] = 'late';
            } else if (idx % 9 === 0 && i % 11 === 0) {
                attendance[dateStr][st.id] = 'absent';
            } else {
                attendance[dateStr][st.id] = 'present';
            }
        });
    }

    const exams = [
        { id: 'ex_1', classId: 'cls_1', title: 'اختبار الشهر الأول - الحروف والقراءة', date: addDays(-15), maxScore: 20, scores: {} },
        { id: 'ex_2', classId: 'cls_1', title: 'اختبار منتصف الفصل - الإملاء والتعبير', date: addDays(4), maxScore: 30, scores: {} },
        { id: 'ex_3', classId: 'cls_2', title: 'اختبار الشهر الأول - القراءة والفهم', date: addDays(-10), maxScore: 25, scores: {} },
        { id: 'ex_4', classId: 'cls_2', title: 'اختبار التلاوة والآداب الإسلامية', date: addDays(7), maxScore: 20, scores: {} }
    ];

    exams.forEach(ex => {
        const clsStudents = students.filter(s => s.classId === ex.classId);
        clsStudents.forEach((st, idx) => {
            const ratio = idx === 7 ? 0.42 : (idx === 0 ? 0.98 : (0.65 + ((idx * 7) % 33) / 100));
            ex.scores[st.id] = Math.round(ex.maxScore * Math.min(1, ratio));
        });
    });

    const homeworks = [
        { id: 'hw_1', classId: 'cls_1', title: 'إعراب الجملة الاسمية - ورقة عمل 1', dueDate: addDays(-3), submissions: {} },
        { id: 'hw_2', classId: 'cls_1', title: 'تلخيص قصة الأمانة', dueDate: addDays(2), submissions: {} },
        { id: 'hw_3', classId: 'cls_2', title: 'حفظ سورة الملك (1-15)', dueDate: addDays(-1), submissions: {} }
    ];
    homeworks.forEach(hw => {
        students.filter(s => s.classId === hw.classId).forEach((st, idx) => {
            hw.submissions[st.id] = idx !== 3 && idx !== 7;
        });
    });

    const behaviorLogs = [];
    const positiveReasons = ['مشاركة متميزة', 'تعاون مع الزملاء', 'تميز وإبداع', 'انضباط والتزام'];
    const negativeReasons = ['عدم إحضار الأدوات', 'إزعاج أثناء الشرح'];
    students.forEach((st, idx) => {
        behaviorLogs.push({
            id: `bh_${idx}_1`,
            studentId: st.id,
            classId: st.classId,
            type: 'positive',
            points: (idx % 3 === 0) ? 5 : 3,
            reason: positiveReasons[idx % positiveReasons.length],
            date: addDays(-(idx % 12))
        });
        if (idx % 4 === 0) {
            behaviorLogs.push({
                id: `bh_${idx}_2`,
                studentId: st.id,
                classId: st.classId,
                type: 'positive',
                points: 4,
                reason: 'إجابة نموذجية',
                date: addDays(-2)
            });
        }
        if (idx === 7 || idx === 16) {
            behaviorLogs.push({
                id: `bh_${idx}_3`,
                studentId: st.id,
                classId: st.classId,
                type: 'negative',
                points: -2,
                reason: negativeReasons[idx % 2],
                date: addDays(-4)
            });
        }
    });

    const schedule = [
        { id: 'sch_1', day: 'الأحد', period: 'الحصة 1 (08:30)', classId: 'cls_1', room: 'قاعة 101' },
        { id: 'sch_2', day: 'الأحد', period: 'الحصة 3 (10:15)', classId: 'cls_2', room: 'قاعة 102' },
        { id: 'sch_3', day: 'الإثنين', period: 'الحصة 2 (09:20)', classId: 'cls_1', room: 'قاعة 101' },
        { id: 'sch_4', day: 'الثلاثاء', period: 'الحصة 1 (08:30)', classId: 'cls_2', room: 'قاعة 102' },
        { id: 'sch_5', day: 'الأربعاء', period: 'الحصة 4 (11:10)', classId: 'cls_1', room: 'قاعة 101' },
        { id: 'sch_6', day: 'الخميس', period: 'الحصة 2 (09:20)', classId: 'cls_2', room: 'قاعة 102' }
    ];

    const lessonPlans = [
        {
            id: 'lp_1',
            classId: 'cls_1',
            date: addDays(0),
            title: 'أركان الجملة الاسمية وعلامات رفع المبتدأ والخبر',
            objectives: '1. أن يميز الطالب بين الجملة الاسمية والفعلية.\n2. أن يحدد المبتدأ والخبر في الجمل المعطاة.\n3. أن يعرب المبتدأ والخبر إعراباً صحيحاً.',
            activities: 'عصف ذهني، بطاقات تفاعلية، عمل تعاوني في مجموعات لاستخراج الجمل الاسمية من النص.',
            tools: 'السبورة الذكية، بطاقات ملونة، كتاب الطالب ص 42.',
            assessment: 'ورقة عمل ختامية قصيرة + أسئلة شفهية فردية.'
        },
        {
            id: 'lp_2',
            classId: 'cls_2',
            date: addDays(1),
            title: 'آداب التعامل مع الوالدين وبرهما',
            objectives: '1. استنتاج فضل بر الوالدين من النصوص الشرعية.\n2. ذكر صور عملية لبر الوالدين في الحياة اليومية.',
            activities: 'قراءة قصة معبرة، نقاش مفتوح، تمثيل أدوار.',
            tools: 'عرض تقديمي، أوراق عمل.',
            assessment: 'كتابة تعهد عملي لبر الوالدين وتقييم المشاركة.'
        }
    ];

    const questions = [
        { id: 'q_1', lesson: 'الجملة الاسمية', type: 'mcq', difficulty: 'سهل', text: 'ما هو الركن الأول الذي تبدأ به الجملة الاسمية؟', options: ['الفعل', 'المبتدأ', 'الفاعل', 'الحرف'], answer: 'المبتدأ' },
        { id: 'q_2', lesson: 'الجملة الاسمية', type: 'mcq', difficulty: 'متوسط', text: 'علامة رفع المبتدأ المفرد هي:', options: ['الفتحة', 'الكسرة', 'الضمة', 'السكون'], answer: 'الضمة' },
        { id: 'q_3', lesson: 'الجملة الاسمية', type: 'tf', difficulty: 'سهل', text: 'الخبر هو الجزء الذي يتمم معنى الجملة مع المبتدأ.', options: ['صح', 'خطأ'], answer: 'صح' },
        { id: 'q_4', lesson: 'الإملاء والهمزات', type: 'mcq', difficulty: 'صعب', text: 'تُكتب الهمزة المتوسطة على الياء إذا كانت:', options: ['مفتوحة بعد فتح', 'مكسورة أو ما قبلها مكسور', 'مضمومة بعد ضم', 'ساكنة بعد فتح'], answer: 'مكسورة أو ما قبلها مكسور' },
        { id: 'q_5', lesson: 'الإملاء والهمزات', type: 'tf', difficulty: 'متوسط', text: 'كلمة (مُؤْمِن) تُكتب همزتها على الواو لأنها ساكنة وما قبلها مضموم.', options: ['صح', 'خطأ'], answer: 'صح' },
        { id: 'q_6', lesson: 'الفهم القرائي', type: 'essay', difficulty: 'متوسط', text: 'اشرح بأسلوبك أهمية القراءة في بناء شخصية الإنسان وتنمية عقله.', options: [], answer: 'تنمي القراءة المعرفة، وتوسع المدارك، وتثري الحصيلة اللغوية، وتساعد على التفكير النقدي.' },
        { id: 'q_7', lesson: 'الجملة الفعلية', type: 'mcq', difficulty: 'سهل', text: 'أي من الكلمات التالية يُعد فعلاً ماضياً؟', options: ['يكتبُ', 'اكتبْ', 'كَتَبَ', 'كتابة'], answer: 'كَتَبَ' },
        { id: 'q_8', lesson: 'الجملة الفعلية', type: 'tf', difficulty: 'سهل', text: 'الفاعل يأتي دائماً منصوباً بالفتحة.', options: ['صح', 'خطأ'], answer: 'خطأ' },
        { id: 'q_9', lesson: 'البلاغة والتعبير', type: 'mcq', difficulty: 'صعب', text: 'في قولنا (العلم نور)، نوع الصورة البيانية هو:', options: ['تشبيه بليغ', 'طباق', 'جناس', 'أسلوب نهي'], answer: 'تشبيه بليغ' },
        { id: 'q_10', lesson: 'البلاغة والتعبير', type: 'essay', difficulty: 'صعب', text: 'أعرب الجملة التالية إعراباً تاماً: (الطالبُ المجتهدُ محبوبٌ).', options: [], answer: 'الطالبُ: مبتدأ مرفوع وعلامة رفعه الضمة. المجتهدُ: نعت مرفوع وعلامة رفعه الضمة. محبوبٌ: خبر مرفوع وعلامة رفعه الضمة.' }
    ];

    const announcements = [
        { id: 'ann_1', classId: 'cls_1', title: 'تذكير بموعد اختبار منتصف الفصل', body: 'أولياء الأمور الكرام، نذكركم بأن اختبار القراءة والفهم لطلاب الصف الأول سيكون يوم الثلاثاء القادم بإذن الله. نتمنى لأبنائنا كل التوفيق.', date: addDays(-1) },
        { id: 'ann_2', classId: 'all', title: 'مسابقة القارئ المبدع', body: 'يسر مدرسة البيان الإعلان عن انطلاق مسابقة القارئ المبدع لهذا الشهر، نرجو تشجيع الطلاب على المشاركة.', date: addDays(-4) }
    ];

    return {
        profile: {
            teacherName: teacherName,
            email: email,
            schoolName: 'مدرسة البيان العربية - برادفورد',
            gradingScale: {
                excellent: 90,
                veryGood: 80,
                good: 70,
                pass: 50
            }
        },
        classes,
        students,
        attendance,
        exams,
        homeworks,
        behaviorLogs,
        schedule,
        lessonPlans,
        questions,
        announcements
    };
}

// ==========================================
// حفظ واسترجاع البيانات
// ==========================================
async function loadTeacherData(user) {
    if (!db || state.isDemoMode) {
        if (!state.data) {
            state.data = createSeedData(user?.displayName || 'أ. عبدالرحمن المنصور', user?.email || 'demo@albayan.edu');
        }
        return state.data;
    }

    try {
        const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'bayanData', 'mainStore');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
            state.data = snap.data();
        } else {
            const name = user.email ? user.email.split('@')[0] : 'معلم البيان';
            state.data = createSeedData(`أ. ${name}`, user.email || '');
            await saveTeacherData();
        }
    } catch (err) {
        console.error("Error loading Firestore data:", err);
        if (!state.data) {
            state.data = createSeedData('أ. معلم البيان', user?.email || '');
        }
    }
    return state.data;
}

window.saveTeacherData = async function(silent = true) {
    persistCurrentSessionData();
    if (!db || !state.user || state.isDemoMode) {
        if (!silent) showToast('تم حفظ التغييرات بنجاح', 'success');
        return;
    }
    try {
        const docRef = doc(db, 'artifacts', appId, 'users', state.user.uid, 'bayanData', 'mainStore');
        await setDoc(docRef, state.data);
        if (!silent) showToast('تم الحفظ في السحابة بنجاح', 'success');
    } catch (err) {
        console.error("Save error:", err);
        showToast('تم الحفظ محلياً (تعذرت المزامنة السحابية)', 'warning');
    }
};

// ==========================================
// نظام المصادقة (Email & Password + حساب معلم جديد)
// ==========================================
function getLocalAccounts() {
    try {
        return JSON.parse(window.name || '{}').bayanAccounts || {};
    } catch (e) {
        return {};
    }
}

function saveLocalAccount(emailKey, accountObj) {
    try {
        const payload = JSON.parse(window.name || '{}');
        payload.bayanAccounts = payload.bayanAccounts || {};
        payload.bayanAccounts[emailKey] = accountObj;
        window.name = JSON.stringify(payload);
    } catch (e) {}
}

function persistCurrentSessionData() {
    if (!state.user || !state.data) return;
    const key = (state.user.email || state.user.uid || 'default').toLowerCase();
    saveLocalAccount(key, {
        uid: state.user.uid,
        email: state.user.email || '',
        name: state.data.profile?.teacherName || 'أ. معلم البيان',
        passwordHash: btoa(unescape(encodeURIComponent(state._sessionPass || ''))),
        data: state.data
    });
}

window.switchAuthMode = function(mode) {
    state.authMode = mode;
    const tabLogin = document.getElementById('tab-login');
    const tabReg = document.getElementById('tab-register');
    const nameGroup = document.getElementById('register-name-group');
    const btn = document.getElementById('auth-submit-btn');

    if (mode === 'login') {
        tabLogin.className = 'flex-1 py-2 rounded-lg text-sm font-bold bg-white dark:bg-slate-700 text-bayan-navy dark:text-amber-400 shadow-sm transition';
        tabReg.className = 'flex-1 py-2 rounded-lg text-sm font-bold text-slate-500 dark:text-slate-400 transition';
        nameGroup.classList.add('hidden');
        btn.innerHTML = '<span>دخول إلى المنصة</span><i data-lucide="arrow-left" class="w-4 h-4"></i>';
    } else {
        tabReg.className = 'flex-1 py-2 rounded-lg text-sm font-bold bg-white dark:bg-slate-700 text-bayan-navy dark:text-amber-400 shadow-sm transition';
        tabLogin.className = 'flex-1 py-2 rounded-lg text-sm font-bold text-slate-500 dark:text-slate-400 transition';
        nameGroup.classList.remove('hidden');
        btn.innerHTML = '<span>إنشاء حساب معلم جديد</span><i data-lucide="user-plus" class="w-4 h-4"></i>';
    }
    if (window.lucide) lucide.createIcons();
};

document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('auth-email').value.trim();
    const emailKey = email.toLowerCase();
    const password = document.getElementById('auth-password').value;
    const nameInput = document.getElementById('auth-name').value.trim();
    const defaultName = nameInput || `أ. ${email.split('@')[0] || 'معلم البيان'}`;
    const btn = document.getElementById('auth-submit-btn');

    if (!email || !email.includes('@')) {
        showToast('يرجى إدخال بريد إلكتروني صحيح.', 'error');
        return;
    }
    if (!password || password.length < 6) {
        showToast('كلمة المرور يجب أن تكون 6 أحرف على الأقل.', 'error');
        return;
    }

    btn.disabled = true;
    btn.style.opacity = '0.75';

    const useLocalFallback = (reasonMessage) => {
        const accounts = getLocalAccounts();
        const encodedPass = btoa(unescape(encodeURIComponent(password)));

        if (state.authMode === 'register') {
            const seed = createSeedData(defaultName, email);
            state.isDemoMode = true;
            state._sessionPass = password;
            state.user = { uid: 'teacher_' + btoa(emailKey).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12), email };
            state.data = seed;
            persistCurrentSessionData();
            showToast(reasonMessage || 'تم إنشاء حساب المعلم الجديد بنجاح!', 'success');
            enterApp();
            return true;
        } else {
            const existing = accounts[emailKey];
            if (existing) {
                if (existing.passwordHash && existing.passwordHash !== encodedPass) {
                    showToast('كلمة المرور غير صحيحة لهذا الحساب.', 'error');
                    return false;
                }
                state.isDemoMode = true;
                state._sessionPass = password;
                state.user = { uid: existing.uid, email: existing.email || email };
                state.data = existing.data || createSeedData(existing.name || defaultName, email);
                showToast('مرحباً بعودتك إلى منصة البيان', 'success');
                enterApp();
                return true;
            } else {
                const seed = createSeedData(defaultName, email);
                state.isDemoMode = true;
                state._sessionPass = password;
                state.user = { uid: 'teacher_' + btoa(emailKey).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12), email };
                state.data = seed;
                persistCurrentSessionData();
                showToast('تم تفعيل حساب المعلم والدخول إلى المنصة', 'success');
                enterApp();
                return true;
            }
        }
    };

    try {
        if (!auth) {
            useLocalFallback('تم إنشاء حساب المعلم وحفظ بياناته بنجاح!');
            return;
        }

        if (state.authMode === 'register') {
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            state.user = cred.user;
            state.isDemoMode = false;
            state._sessionPass = password;
            state.data = createSeedData(defaultName, email);
            persistCurrentSessionData();
            await saveTeacherData(false);
            showToast('تم إنشاء حسابك وتجهيز فصولك بنجاح!', 'success');
            enterApp();
        } else {
            const cred = await signInWithEmailAndPassword(auth, email, password);
            state.user = cred.user;
            state.isDemoMode = false;
            state._sessionPass = password;
            await loadTeacherData(cred.user);
            persistCurrentSessionData();
            showToast('مرحباً بعودتك إلى منصة البيان', 'success');
            enterApp();
        }
    } catch (error) {
        console.warn("Auth fallback triggered:", error?.code || error);
        if (error?.code === 'auth/email-already-in-use') {
            showToast('هذا البريد الإلكتروني مسجل مسبقاً، جرب تسجيل الدخول.', 'error');
        } else if (error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential') {
            const accounts = getLocalAccounts();
            const encodedPass = btoa(unescape(encodeURIComponent(password)));
            if (accounts[emailKey] && accounts[emailKey].passwordHash && accounts[emailKey].passwordHash !== encodedPass) {
                showToast('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'error');
            } else {
                useLocalFallback('تم تسجيل الدخول إلى حسابك بنجاح');
            }
        } else {
            useLocalFallback(state.authMode === 'register' ? 'تم إنشاء حساب المعلم الجديد بنجاح!' : 'تم تسجيل الدخول بنجاح');
        }
    } finally {
        btn.disabled = false;
        btn.style.opacity = '1';
    }
});

window.quickDemoLogin = async function() {
    state.isDemoMode = true;
    try {
        if (auth) {
            if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                const cred = await signInWithCustomToken(auth, __initial_auth_token);
                state.user = cred.user;
                state.isDemoMode = false;
                await loadTeacherData(cred.user);
            } else {
                const cred = await signInAnonymously(auth);
                state.user = cred.user;
                state.isDemoMode = false;
                await loadTeacherData(cred.user);
            }
        } else {
            state.user = { uid: 'demo-user', email: 'demo@albayan.edu' };
            state.data = createSeedData();
        }
    } catch (e) {
        state.user = { uid: 'demo-user', email: 'demo@albayan.edu' };
        state.data = createSeedData();
    }
    showToast('تم الدخول للحساب التجريبي بنجاح', 'success');
    enterApp();
};

window.logoutUser = async function() {
    try {
        if (auth && !state.isDemoMode) await signOut(auth);
    } catch (e) {}
    state.user = null;
    state.isDemoMode = false;
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
};

function enterApp() {
    if (!state.data) {
        state.data = createSeedData(state.user?.displayName || 'أ. عبدالرحمن المنصور', state.user?.email || 'teacher@albayan.edu');
    }
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    updateProfileUI();
    updateGlobalClassSelect();
    renderSidebar();
    navigateTo(state.activeSection);
}

function showAuthScreen() {
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
}

const bootFallbackTimer = setTimeout(() => {
    if (!state.user) showAuthScreen();
}, 1800);

if (auth) {
    onAuthStateChanged(auth, async (user) => {
        clearTimeout(bootFallbackTimer);
        if (user && !user.isAnonymous) {
            state.user = user;
            await loadTeacherData(user);
            enterApp();
        } else {
            showAuthScreen();
        }
    }, (err) => {
        clearTimeout(bootFallbackTimer);
        console.warn("Auth listener error:", err);
        showAuthScreen();
    });
} else {
    clearTimeout(bootFallbackTimer);
    showAuthScreen();
}

// ==========================================
// أدوات مساعدة للواجهة والعمليات الحسابية
// ==========================================
window.showToast = function(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    const colors = {
        success: 'bg-emerald-600 text-white border-emerald-400',
        error: 'bg-red-600 text-white border-red-400',
        warning: 'bg-amber-500 text-white border-amber-300',
        info: 'bg-bayan-navy text-white border-amber-500/40'
    };
    toast.className = `${colors[type] || colors.info} px-4 py-3 rounded-xl shadow-xl border text-xs font-bold flex items-center gap-2 transition-all duration-300 transform translate-y-2 opacity-0`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    });
    setTimeout(() => {
        toast.classList.add('opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3200);
};

window.customConfirm = function(title, message) {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        modal.classList.remove('hidden');
        modal.classList.add('flex');

        const cleanup = (result) => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            resolve(result);
        };
        document.getElementById('confirm-ok').onclick = () => cleanup(true);
        document.getElementById('confirm-cancel').onclick = () => cleanup(false);
    });
};

window.toggleSidebar = function() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const isAr = state.lang === 'ar';
    sidebar.classList.toggle(isAr ? 'translate-x-full' : '-translate-x-full');
    overlay.classList.toggle('hidden');
};

window.toggleDarkMode = function() {
    const html = document.documentElement;
    html.classList.toggle('dark');
    const isDark = html.classList.contains('dark');
    const icon = document.getElementById('theme-icon');
    icon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    lucide.createIcons();
    if (state.activeSection === 'dashboard' || state.activeSection === 'reports') {
        navigateTo(state.activeSection);
    }
};

function updateProfileUI() {
    const p = state.data.profile;
    document.getElementById('sidebar-teacher-name').textContent = p.teacherName;
    document.getElementById('sidebar-school-name').textContent = p.schoolName;
    document.getElementById('sidebar-teacher-initial').textContent = p.teacherName.replace('أ.', '').trim().charAt(0) || 'م';
}

window.updateGlobalClassSelect = function() {
    const sel = document.getElementById('global-class-filter');
    const tr = t();
    sel.innerHTML = `<option value="all">${tr.allClasses}</option>` + 
        state.data.classes.map(c => `<option value="${c.id}" ${state.selectedClassId === c.id ? 'selected' : ''}>${c.name} (${c.subject})</option>`).join('');
};

window.onGlobalClassChange = function(val) {
    state.selectedClassId = val;
    navigateTo(state.activeSection);
};

function renderSidebar() {
    const nav = document.getElementById('sidebar-nav');
    const tr = t();
    const brandTitle = document.querySelector('#sidebar h1');
    const brandSub = document.querySelector('#sidebar span.text-amber-400');
    if (brandTitle) brandTitle.textContent = tr.appName;
    if (brandSub) brandSub.textContent = tr.appSub;

    nav.innerHTML = SECTION_ICONS.map(sec => {
        const active = state.activeSection === sec.id;
        const label = tr.sections[sec.id][0];
        return `
            <button onclick="navigateTo('${sec.id}')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                active 
                ? 'gold-gradient text-white shadow-md shadow-amber-500/20' 
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }">
                <i data-lucide="${sec.icon}" class="w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-amber-400'}"></i>
                <span class="truncate">${label}</span>
            </button>
        `;
    }).join('');
    lucide.createIcons();
}

window.calculateGradeLabel = function(percentage) {
    const s = state.data.profile.gradingScale;
    const gl = t().gradesLabel;
    if (percentage >= s.excellent) return { label: gl.excellent, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200', isWeak: false };
    if (percentage >= s.veryGood) return { label: gl.veryGood, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 border-blue-200', isWeak: false };
    if (percentage >= s.good) return { label: gl.good, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200', isWeak: false };
    if (percentage >= s.pass) return { label: gl.pass, color: 'text-slate-600 bg-slate-100 dark:bg-slate-800 border-slate-300', isWeak: false };
    return { label: gl.weak, color: 'text-red-600 bg-red-50 dark:bg-red-950/60 border-red-300 font-extrabold', isWeak: true };
};

window.getStudentAbsenceCount = function(studentId) {
    let count = 0;
    Object.values(state.data.attendance).forEach(dayMap => {
        if (dayMap[studentId] === 'absent') count++;
    });
    return count;
};

window.getStudentAverage = function(studentId) {
    const st = state.data.students.find(s => s.id === studentId);
    if (!st) return 0;
    const classExams = state.data.exams.filter(e => e.classId === st.classId);
    let totalEarned = 0, totalMax = 0;
    classExams.forEach(ex => {
        if (ex.scores[studentId] !== undefined && ex.scores[studentId] !== null && ex.scores[studentId] !== '') {
            totalEarned += Number(ex.scores[studentId]);
            totalMax += Number(ex.maxScore);
        }
    });
    return totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
};

window.getStudentBehaviorPoints = function(studentId, onlyThisMonth = false) {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    return state.data.behaviorLogs
        .filter(log => {
            if (log.studentId !== studentId) return false;
            if (!onlyThisMonth) return true;
            const d = new Date(log.date);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        })
        .reduce((acc, item) => acc + Number(item.points), 0);
};

window.navigateTo = function(sectionId, extraParam = null) {
    state.activeSection = sectionId;
    const tr = t();
    const secInfo = tr.sections[sectionId] || tr.sections.dashboard;
    document.getElementById('page-title').textContent = secInfo[0];
    document.getElementById('page-subtitle').textContent = secInfo[1];
    renderSidebar();

    const sidebar = document.getElementById('sidebar');
    const isAr = state.lang === 'ar';
    const hiddenClass = isAr ? 'translate-x-full' : '-translate-x-full';
    if (!sidebar.classList.contains(hiddenClass) && window.innerWidth < 1024) {
        toggleSidebar();
    }

    const container = document.getElementById('main-content');
    switch (sectionId) {
        case 'dashboard': renderDashboard(container); break;
        case 'classes': renderClasses(container); break;
        case 'students': renderStudents(container); break;
        case 'attendance': renderAttendance(container); break;
        case 'grades': renderGrades(container); break;
        case 'homework': renderHomework(container); break;
        case 'behavior': renderBehavior(container); break;
        case 'leaderboard': renderLeaderboard(container); break;
        case 'schedule': renderSchedule(container); break;
        case 'lessons': renderLessons(container); break;
        case 'questions': renderQuestions(container); break;
        case 'reports': renderReports(container, extraParam); break;
        case 'announcements': renderAnnouncements(container); break;
        case 'settings': renderSettings(container); break;
    }
    lucide.createIcons();
};

// ==========================================
// 1. لوحة التحكم (Dashboard)
// ==========================================
function renderDashboard(container) {
    const d = state.data;
    const tr = t();
    const st = tr.stats;
    const isAr = state.lang === 'ar';
    const totalClasses = d.classes.length;
    const totalStudents = d.students.length;

    const dates = Object.keys(d.attendance).sort();
    const latestDate = dates[dates.length - 1];
    let presentCount = 0, totalToday = 0;
    if (latestDate && d.attendance[latestDate]) {
        Object.values(d.attendance[latestDate]).forEach(status => {
            totalToday++;
            if (status === 'present' || status === 'late') presentCount++;
        });
    }
    const todayAttRate = totalToday > 0 ? Math.round((presentCount / totalToday) * 100) : 100;

    const todayStr = new Date().toISOString().split('T')[0];
    let overdueSubmissions = 0;
    d.homeworks.forEach(hw => {
        if (hw.dueDate <= todayStr) {
            const clsStudents = d.students.filter(s => s.classId === hw.classId);
            clsStudents.forEach(st => {
                if (!hw.submissions[st.id]) overdueSubmissions++;
            });
        }
    });

    const upcomingExams = d.exams
        .filter(e => e.date >= todayStr)
        .sort((a, b) => a.date.localeCompare(b.date));

    const classAverages = d.classes.map(cls => {
        const sts = d.students.filter(s => s.classId === cls.id);
        const avg = sts.length > 0 ? Math.round(sts.reduce((sum, s) => sum + getStudentAverage(s.id), 0) / sts.length) : 0;
        return { ...cls, avg, count: sts.length };
    });

    container.innerHTML = `
        <div class="space-y-6">
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-xs font-bold text-slate-500 dark:text-slate-400">${st.classesCount}</p>
                        <h3 class="text-2xl font-extrabold text-bayan-navy dark:text-white mt-1">${totalClasses}</h3>
                        <span class="text-[11px] text-amber-600 font-semibold">${st.activeClasses}</span>
                    </div>
                    <div class="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-bayan-blue flex items-center justify-center">
                        <i data-lucide="school" class="w-6 h-6"></i>
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-xs font-bold text-slate-500 dark:text-slate-400">${st.totalStudents}</p>
                        <h3 class="text-2xl font-extrabold text-bayan-navy dark:text-white mt-1">${totalStudents}</h3>
                        <span class="text-[11px] text-emerald-600 font-semibold">${st.registeredSys}</span>
                    </div>
                    <div class="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
                        <i data-lucide="users" class="w-6 h-6"></i>
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-xs font-bold text-slate-500 dark:text-slate-400">${st.attRate} (${latestDate || ''})</p>
                        <h3 class="text-2xl font-extrabold text-emerald-600 mt-1">${todayAttRate}%</h3>
                        <span class="text-[11px] text-slate-500">${presentCount} / ${totalToday}</span>
                    </div>
                    <div class="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                        <i data-lucide="user-check" class="w-6 h-6"></i>
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-xs font-bold text-slate-500 dark:text-slate-400">${st.overdueHw}</p>
                        <h3 class="text-2xl font-extrabold text-red-600 mt-1">${overdueSubmissions}</h3>
                        <span class="text-[11px] text-red-500 font-semibold">${st.needsFollowup}</span>
                    </div>
                    <div class="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/60 text-red-600 flex items-center justify-center">
                        <i data-lucide="alert-circle" class="w-6 h-6"></i>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                    <div class="flex items-center justify-between mb-4">
                        <div>
                            <h3 class="font-bold text-base text-bayan-navy dark:text-white">${st.attChartTitle}</h3>
                            <p class="text-xs text-slate-500">${st.attChartSub}</p>
                        </div>
                        <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">${st.last28Days}</span>
                    </div>
                    <div class="h-64 w-full">
                        <canvas id="attendanceChart"></canvas>
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                    <div>
                        <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-1">${st.classAvgTitle}</h3>
                        <p class="text-xs text-slate-500 mb-4">${st.classAvgSub}</p>
                        <div class="space-y-4">
                            ${classAverages.map(c => `
                                <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700">
                                    <div class="flex justify-between items-center mb-1.5">
                                        <span class="font-bold text-xs text-slate-800 dark:text-white">${c.name}</span>
                                        <span class="font-extrabold text-xs text-amber-600">${c.avg}%</span>
                                    </div>
                                    <div class="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div class="h-full gold-gradient rounded-full" style="width: ${c.avg}%"></div>
                                    </div>
                                    <p class="text-[11px] text-slate-500 mt-1.5">${c.subject} • ${c.count} ${isAr ? 'طلاب' : 'pupils'}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <button onclick="navigateTo('grades')" class="mt-4 w-full py-2.5 rounded-xl bg-bayan-navy text-white text-xs font-bold hover:opacity-90 transition">${st.viewGradesBtn}</button>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                    <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-3 flex items-center gap-2">
                        <i data-lucide="calendar-clock" class="w-5 h-5 text-amber-500"></i>
                        <span>${st.upcomingExams}</span>
                    </h3>
                    ${upcomingExams.length === 0 ? `<p class="text-xs text-slate-500 py-4">${st.noUpcomingExams}</p>` : `
                        <div class="space-y-3">
                            ${upcomingExams.map(ex => {
                                const cls = d.classes.find(c => c.id === ex.classId);
                                return `
                                    <div class="flex items-center justify-between p-3.5 rounded-xl bg-blue-50/50 dark:bg-slate-800 border border-blue-100 dark:border-slate-700">
                                        <div>
                                            <h4 class="font-bold text-xs text-slate-900 dark:text-white">${ex.title}</h4>
                                            <p class="text-[11px] text-slate-500 mt-0.5">${cls ? cls.name : ''} • ${isAr ? 'الدرجة النهائية' : 'Max Marks'}: ${ex.maxScore}</p>
                                        </div>
                                        <span class="px-3 py-1 rounded-lg bg-bayan-navy text-amber-300 text-xs font-bold">${ex.date}</span>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    `}
                </div>

                <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                    <h3 class="font-bold text-base text-red-600 mb-3 flex items-center gap-2">
                        <i data-lucide="bell-ring" class="w-5 h-5"></i>
                        <span>${st.absenceAlerts}</span>
                    </h3>
                    <div class="space-y-2.5 max-h-56 overflow-y-auto">
                        ${(() => {
                            const flagged = d.students.map(s => ({ ...s, abs: getStudentAbsenceCount(s.id) })).filter(s => s.abs > 3);
                            if (flagged.length === 0) return `<p class="text-xs text-emerald-600 font-semibold py-4">${st.noAbsenceAlerts}</p>`;
                            return flagged.map(pupil => {
                                const cls = d.classes.find(c => c.id === pupil.classId);
                                return `
                                    <div class="flex items-center justify-between p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
                                        <div>
                                            <p class="font-bold text-xs text-slate-900 dark:text-white">${pupil.name}</p>
                                            <p class="text-[11px] text-slate-500">${cls ? cls.name : ''}</p>
                                        </div>
                                        <div class="flex items-center gap-2">
                                            <span class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold">${pupil.abs} ${st.daysAbsent}</span>
                                            <button onclick="navigateTo('reports', '${pupil.id}')" class="p-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-amber-600 shadow-xs">
                                                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                                            </button>
                                        </div>
                                    </div>
                                `;
                            }).join('');
                        })()}
                    </div>
                </div>
            </div>
        </div>
    `;

    const ctx = document.getElementById('attendanceChart');
    if (ctx) {
        const sortedDates = Object.keys(d.attendance).sort();
        const weeks = st.weeks;
        const weekRates = [0, 1, 2, 3].map(wIdx => {
            const chunk = sortedDates.slice(wIdx * 5, (wIdx + 1) * 5);
            if (chunk.length === 0) return 95;
            let p = 0, t = 0;
            chunk.forEach(dt => {
                Object.values(d.attendance[dt]).forEach(v => {
                    t++;
                    if (v === 'present' || v === 'late') p++;
                });
            });
            return t > 0 ? Math.round((p / t) * 100) : 95;
        });

        const isDark = document.documentElement.classList.contains('dark');
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: weeks,
                datasets: [{
                    label: 'نسبة الحضور %',
                    data: weekRates,
                    borderColor: '#D97706',
                    backgroundColor: 'rgba(217, 119, 6, 0.15)',
                    borderWidth: 3,
                    pointBackgroundColor: '#1E40AF',
                    pointRadius: 5,
                    fill: true,
                    tension: 0.35
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: {
                        min: 50,
                        max: 100,
                        ticks: { color: isDark ? '#94a3b8' : '#475569', font: { family: 'Cairo' } },
                        grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' }
                    },
                    x: {
                        ticks: { color: isDark ? '#94a3b8' : '#475569', font: { family: 'Cairo', weight: 'bold' } },
                        grid: { display: false }
                    }
                }
            }
        });
    }
}

// ==========================================
// 2. الفصول الدراسية (Classes)
// ==========================================
function renderClasses(container) {
    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4 flex items-center gap-2">
                    <i data-lucide="plus-circle" class="w-5 h-5 text-amber-500"></i>
                    <span>إضافة فصل دراسي جديد</span>
                </h3>
                <form id="add-class-form" class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input type="text" id="cls-name" required placeholder="اسم الفصل (مثال: الصف الثالث)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:border-amber-500 focus:outline-none">
                    <input type="text" id="cls-stage" required placeholder="المرحلة (مثال: الابتدائية)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:border-amber-500 focus:outline-none">
                    <input type="text" id="cls-subject" required placeholder="المادة (مثال: اللغة العربية)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:border-amber-500 focus:outline-none">
                    <button type="submit" class="py-2.5 px-5 rounded-xl gold-gradient text-white font-bold text-xs shadow hover:opacity-95 transition">إضافة الفصل</button>
                </form>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                ${state.data.classes.map(cls => {
                    const sts = state.data.students.filter(s => s.classId === cls.id);
                    const avg = sts.length > 0 ? Math.round(sts.reduce((acc, s) => acc + getStudentAverage(s.id), 0) / sts.length) : 0;
                    return `
                        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden hover:shadow-md transition flex flex-col justify-between">
                            <div>
                                <div class="navy-gradient p-4 text-white flex justify-between items-start">
                                    <div>
                                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">${cls.stage}</span>
                                        <h4 class="text-lg font-extrabold mt-1.5">${cls.name}</h4>
                                        <p class="text-xs text-slate-300">${cls.subject}</p>
                                    </div>
                                    <button onclick="deleteClass('${cls.id}')" class="p-1.5 rounded-lg bg-white/10 hover:bg-red-500/80 text-white transition" title="حذف الفصل">
                                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                                    </button>
                                </div>
                                <div class="p-5 grid grid-cols-2 gap-4">
                                    <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-center">
                                        <p class="text-[11px] text-slate-500">عدد الطلاب</p>
                                        <p class="text-xl font-extrabold text-bayan-navy dark:text-white mt-0.5">${sts.length}</p>
                                    </div>
                                    <div class="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 text-center">
                                        <p class="text-[11px] text-amber-700 dark:text-amber-400">متوسط الفصل</p>
                                        <p class="text-xl font-extrabold text-amber-600 mt-0.5">${avg}%</p>
                                    </div>
                                </div>
                            </div>
                            <div class="px-5 pb-4 flex gap-2">
                                <button onclick="state.selectedClassId='${cls.id}'; updateGlobalClassSelect(); navigateTo('students');" class="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-white text-xs font-bold transition">الطلاب</button>
                                <button onclick="state.selectedClassId='${cls.id}'; updateGlobalClassSelect(); navigateTo('attendance');" class="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-bayan-navy hover:text-white text-xs font-bold transition">الغياب</button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    document.getElementById('add-class-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.classes.push({
            id: 'cls_' + Date.now(),
            name: document.getElementById('cls-name').value.trim(),
            stage: document.getElementById('cls-stage').value.trim(),
            subject: document.getElementById('cls-subject').value.trim()
        });
        await saveTeacherData(false);
        updateGlobalClassSelect();
        renderClasses(container);
        lucide.createIcons();
    });
}

window.deleteClass = async function(classId) {
    const ok = await customConfirm('حذف الفصل', 'هل أنت متأكد من حذف هذا الفصل؟');
    if (!ok) return;
    state.data.classes = state.data.classes.filter(c => c.id !== classId);
    if (state.selectedClassId === classId) state.selectedClassId = 'all';
    await saveTeacherData(false);
    updateGlobalClassSelect();
    navigateTo('classes');
};

// ==========================================
// 3. الطلاب + استيراد ملف Excel (Students)
// ==========================================
function renderStudents(container) {
    const searchQuery = window._studentSearch || '';
    const filterCls = state.selectedClassId;

    const filtered = state.data.students.filter(st => {
        const matchCls = filterCls === 'all' || st.classId === filterCls;
        const matchSearch = st.name.includes(searchQuery) || st.parentPhone.includes(searchQuery);
        return matchCls && matchSearch;
    });

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <h3 class="font-bold text-base text-bayan-navy dark:text-white flex items-center gap-2">
                        <i data-lucide="user-plus" class="w-5 h-5 text-amber-500"></i>
                        <span>إضافة طالب جديد أو استيراد قائمة من ملف Excel</span>
                    </h3>
                    <div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <select id="excel-target-class" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
                            ${state.data.classes.map(c => `<option value="${c.id}" ${filterCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                        </select>
                        <button type="button" onclick="triggerExcelFilePicker()" class="cursor-pointer py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow flex items-center gap-2 transition">
                            <i data-lucide="file-up" class="w-4 h-4"></i>
                            <span>استيراد من ملف Excel (.xlsx)</span>
                        </button>
                        <input type="file" id="excel-import-input" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" onchange="importStudentsFromExcel(this)" class="hidden">
                    </div>
                </div>
                <form id="add-student-form" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <input type="text" id="st-name" required placeholder="اسم الطالب الكامل" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <select id="st-class" required class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                        ${state.data.classes.map(c => `<option value="${c.id}" ${filterCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                    <input type="text" id="st-phone" required placeholder="واتساب ولي الأمر (مثال: 447700900123)" dir="ltr" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <input type="text" id="st-notes" placeholder="ملاحظات المعلم (اختياري)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <button type="submit" class="py-2.5 px-4 rounded-xl gold-gradient text-white font-bold text-xs shadow hover:opacity-95">حفظ الطالب</button>
                </form>
                <p class="text-[11px] text-slate-500 mt-2.5">يدعم الاستيراد التلقائي الأعمدة العربية والإنجليزية (الاسم / Name، واتساب / الهاتف / Phone، ملاحظات / Notes) ويضيفهم إلى الفصل المحدد.</p>
            </div>

            <div class="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div class="relative w-full sm:w-80">
                    <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute right-3.5 top-3"></i>
                    <input type="text" value="${searchQuery}" oninput="window._studentSearch=this.value; navigateTo('students');" placeholder="ابحث باسم الطالب أو رقم ولي الأمر..." class="w-full pr-10 pl-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:border-amber-500 focus:outline-none">
                </div>
                <div class="flex items-center gap-2 w-full sm:w-auto">
                    <span class="text-xs text-slate-500 whitespace-nowrap">تصفية بالفصل:</span>
                    <select onchange="onGlobalClassChange(this.value)" class="w-full sm:w-48 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <option value="all" ${filterCls === 'all' ? 'selected' : ''}>جميع الفصول (${state.data.students.length})</option>
                        ${state.data.classes.map(c => `<option value="${c.id}" ${filterCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                ${filtered.map(st => {
                    const cls = state.data.classes.find(c => c.id === st.classId);
                    const avg = getStudentAverage(st.id);
                    const pts = getStudentBehaviorPoints(st.id);
                    const abs = getStudentAbsenceCount(st.id);
                    return `
                        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:border-amber-500/40 transition flex flex-col justify-between">
                            <div>
                                <div class="flex items-start justify-between gap-3">
                                    <div class="flex items-center gap-3">
                                        <div class="w-12 h-12 rounded-2xl navy-gradient text-amber-300 font-extrabold text-lg flex items-center justify-center shrink-0">
                                            ${st.name.charAt(0)}
                                        </div>
                                        <div>
                                            <h4 class="font-bold text-sm text-slate-900 dark:text-white">${st.name}</h4>
                                            <span class="text-[11px] font-semibold text-amber-600">${cls ? cls.name : ''}</span>
                                        </div>
                                    </div>
                                    <button onclick="deleteStudent('${st.id}')" class="text-slate-400 hover:text-red-500 p-1"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                                </div>

                                <div class="mt-4 grid grid-cols-3 gap-2 text-center bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-xl">
                                    <div>
                                        <span class="text-[10px] text-slate-500 block">المعدل</span>
                                        <span class="text-xs font-extrabold text-bayan-blue dark:text-blue-400">${avg}%</span>
                                    </div>
                                    <div>
                                        <span class="text-[10px] text-slate-500 block">السلوك</span>
                                        <span class="text-xs font-extrabold text-amber-600">+${pts}</span>
                                    </div>
                                    <div>
                                        <span class="text-[10px] text-slate-500 block">الغياب</span>
                                        <span class="text-xs font-extrabold ${abs > 3 ? 'text-red-600' : 'text-slate-700 dark:text-slate-300'}">${abs} أيام</span>
                                    </div>
                                </div>

                                <div class="mt-3">
                                    <label class="text-[10px] font-bold text-slate-400 block mb-1">ملاحظات المعلم:</label>
                                    <input type="text" value="${st.notes || ''}" onchange="updateStudentNote('${st.id}', this.value)" placeholder="أضف ملاحظة..." class="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-xs">
                                </div>
                            </div>

                            <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                <a href="https://wa.me/${st.parentPhone.replace(/[^0-9]/g, '')}" target="_blank" class="flex-1 py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition">
                                    <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                                    <span>واتساب ولي الأمر</span>
                                </a>
                                <button onclick="navigateTo('reports', '${st.id}')" class="py-2 px-3 rounded-xl bg-bayan-navy text-white text-xs font-bold hover:opacity-90 transition">التقرير</button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    document.getElementById('add-student-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.students.push({
            id: 'std_' + Date.now(),
            name: document.getElementById('st-name').value.trim(),
            classId: document.getElementById('st-class').value,
            parentPhone: document.getElementById('st-phone').value.trim(),
            notes: document.getElementById('st-notes').value.trim()
        });
        await saveTeacherData(false);
        navigateTo('students');
    });
}

window.updateStudentNote = async function(studentId, note) {
    const st = state.data.students.find(s => s.id === studentId);
    if (st) {
        st.notes = note;
        await saveTeacherData(false);
    }
};

window.deleteStudent = async function(studentId) {
    const ok = await customConfirm('حذف الطالب', 'هل تريد حذف ملف هذا الطالب نهائياً؟');
    if (!ok) return;
    state.data.students = state.data.students.filter(s => s.id !== studentId);
    await saveTeacherData(false);
    navigateTo('students');
};

window.triggerExcelFilePicker = function() {
    const input = document.getElementById('excel-import-input');
    if (!input) return;
    input.value = '';
    input.click();
};

window.importStudentsFromExcel = async function(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;

    const targetClassId =
        document.getElementById('excel-target-class')?.value ||
        document.getElementById('st-class')?.value ||
        (state.selectedClassId !== 'all' ? state.selectedClassId : state.data.classes[0]?.id);

    if (!targetClassId) {
        showToast('يرجى إضافة فصل دراسي أولاً قبل استيراد الطلاب.', 'warning');
        inputEl.value = '';
        return;
    }

    const parseCsvFallback = (text) => {
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        return lines.map((line, idx) => {
            const cols = line.split(/[,;\t]/).map(c => c.replace(/^["']|["']$/g, '').trim());
            return {
                name: cols[0] || '',
                phone: cols[1] || `447700900${idx + 10}`,
                notes: cols[2] || 'تمت الإضافة تلقائياً من ملف Excel'
            };
        });
    };

    const extractStudentsFromWorkbook = (workbook) => {
        const extracted = [];
        const nameKeywords = ['اسم', 'تلميذ', 'طالب', 'الاسم', 'pupil', 'student', 'name', 'full name', 'first name', 'surname'];
        const phoneKeywords = ['واتساب', 'هاتف', 'جوال', 'رقم', 'whatsapp', 'phone', 'mobile', 'contact', 'tel'];
        const noteKeywords = ['ملاحظ', 'سلوك', 'مستوى', 'فصل', 'note', 'comment', 'remark', 'class', 'year'];

        for (const sheetName of workbook.SheetNames) {
            const ws = workbook.Sheets[sheetName];
            if (!ws) continue;

            const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
            if (!matrix || matrix.length === 0) continue;

            let headerRowIdx = -1;
            let nameColIdx = -1;
            let phoneColIdx = -1;
            let noteColIdx = -1;

            for (let r = 0; r < Math.min(matrix.length, 10); r++) {
                const row = matrix[r] || [];
                row.forEach((cell, cIdx) => {
                    const val = String(cell || '').trim().toLowerCase();
                    if (!val) return;
                    if (nameColIdx === -1 && nameKeywords.some(k => val.includes(k))) {
                        nameColIdx = cIdx;
                        headerRowIdx = r;
                    }
                    if (phoneColIdx === -1 && phoneKeywords.some(k => val.includes(k))) {
                        phoneColIdx = cIdx;
                    }
                    if (noteColIdx === -1 && noteKeywords.some(k => val.includes(k))) {
                        noteColIdx = cIdx;
                    }
                });
                if (nameColIdx !== -1) break;
            }

            const startRow = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;

            for (let r = startRow; r < matrix.length; r++) {
                const row = matrix[r] || [];
                let candidateName = nameColIdx >= 0 ? String(row[nameColIdx] || '').trim() : '';

                if (!candidateName) {
                    for (let c = 0; c < row.length; c++) {
                        const cellStr = String(row[c] || '').trim();
                        if (!cellStr) continue;
                        const isPureNumber = /^[+\d\s\-()/.]+$/.test(cellStr);
                        const isSummaryWord = /^(المجموع|الإجمالي|المتوسط|total|average|sum|name|الاسم)$/i.test(cellStr);
                        if (!isPureNumber && !isSummaryWord && cellStr.length >= 2) {
                            candidateName = cellStr;
                            break;
                        }
                    }
                }

                if (!candidateName) continue;
                if (/^(المجموع|الإجمالي|المتوسط|total|average|sum)$/i.test(candidateName)) continue;

                let candidatePhone = phoneColIdx >= 0 ? String(row[phoneColIdx] || '').trim() : '';
                if (!candidatePhone) {
                    const foundPhone = row.find(c => {
                        const s = String(c || '').trim();
                        return s !== candidateName && /^[+\d\s\-()]{6,}$/.test(s);
                    });
                    candidatePhone = foundPhone ? String(foundPhone).trim() : '';
                }

                const candidateNote = noteColIdx >= 0 ? String(row[noteColIdx] || '').trim() : '';

                extracted.push({
                    name: candidateName,
                    phone: candidatePhone || `447700900${extracted.length + 10}`,
                    notes: candidateNote || 'تمت الإضافة تلقائياً من ملف Excel'
                });
            }

            if (extracted.length > 0) break;
        }

        return extracted;
    };

    const finalizeImport = async (studentsList) => {
        const validStudents = (studentsList || []).filter(item => item && item.name && item.name.trim().length > 0);
        if (validStudents.length === 0) {
            showToast('لم يتم العثور على أسماء طلاب صالحة داخل الملف.', 'error');
            inputEl.value = '';
            return;
        }

        validStudents.forEach((item, idx) => {
            state.data.students.push({
                id: 'std_xl_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 6),
                classId: targetClassId,
                name: item.name.trim(),
                parentPhone: String(item.phone || '').trim() || `447700900${idx + 10}`,
                notes: String(item.notes || '').trim() || 'تمت الإضافة تلقائياً من ملف Excel'
            });
        });

        state.selectedClassId = targetClassId;
        updateGlobalClassSelect();
        await saveTeacherData(false);
        showToast(`تم استيراد وإضافة ${validStudents.length} طالب/طالبة بنجاح!`, 'success');
        navigateTo('students');
        inputEl.value = '';
    };

    try {
        const arrayBuffer = await file.arrayBuffer();
        if (typeof XLSX !== 'undefined') {
            const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
            const parsed = extractStudentsFromWorkbook(workbook);
            await finalizeImport(parsed);
        } else {
            const text = new TextDecoder('utf-8').decode(arrayBuffer);
            await finalizeImport(parseCsvFallback(text));
        }
    } catch (err) {
        console.error('Excel import error:', err);
        try {
            const fallbackText = await file.text();
            await finalizeImport(parseCsvFallback(fallbackText));
        } catch (e2) {
            showToast('تعذر قراءة الملف. تأكد من أنه ملف Excel أو CSV صالح.', 'error');
            inputEl.value = '';
        }
    }
};

// ==========================================
// 4. الغياب والحضور (Attendance)
// ==========================================
function renderAttendance(container) {
    const todayStr = new Date().toISOString().split('T')[0];
    if (!window._attDate) window._attDate = todayStr;
    const activeCls = state.selectedClassId === 'all' ? (state.data.classes[0]?.id || '') : state.selectedClassId;
    const students = state.data.students.filter(s => s.classId === activeCls);
    const dayRecord = state.data.attendance[window._attDate] || {};

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                <div class="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <div>
                        <label class="block text-[11px] font-bold text-slate-500 mb-1">التاريخ</label>
                        <input type="date" value="${window._attDate}" onchange="window._attDate=this.value; navigateTo('attendance');" class="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    </div>
                    <div>
                        <label class="block text-[11px] font-bold text-slate-500 mb-1">الفصل الدراسي</label>
                        <select onchange="state.selectedClassId=this.value; updateGlobalClassSelect(); navigateTo('attendance');" class="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            ${state.data.classes.map(c => `<option value="${c.id}" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <button onclick="markAllPresent('${activeCls}')" class="w-full md:w-auto py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow flex items-center justify-center gap-2 transition">
                    <i data-lucide="check-check" class="w-4 h-4"></i>
                    <span>تحضير الكل (الكل حاضر)</span>
                </button>
            </div>

            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-right border-collapse">
                        <thead class="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs">
                            <tr>
                                <th class="p-4 font-bold">#</th>
                                <th class="p-4 font-bold">اسم الطالب</th>
                                <th class="p-4 font-bold text-center">إجمالي الغياب</th>
                                <th class="p-4 font-bold text-center">الحالة ليوم (${window._attDate})</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                            ${students.map((st, idx) => {
                                const status = dayRecord[st.id] || 'present';
                                const totalAbs = getStudentAbsenceCount(st.id);
                                const isWarning = totalAbs > 3;
                                return `
                                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                                        <td class="p-4 font-bold text-slate-400">${idx + 1}</td>
                                        <td class="p-4">
                                            <div class="flex items-center gap-2">
                                                <span class="font-bold text-slate-900 dark:text-white">${st.name}</span>
                                                ${isWarning ? `<span class="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950 text-red-600 text-[10px] font-extrabold flex items-center gap-1"><i data-lucide="alert-triangle" class="w-3 h-3"></i> تجاوز 3 أيام غياب!</span>` : ''}
                                            </div>
                                        </td>
                                        <td class="p-4 text-center">
                                            <span class="font-extrabold ${isWarning ? 'text-red-600' : 'text-slate-600 dark:text-slate-300'}">${totalAbs} أيام</span>
                                        </td>
                                        <td class="p-4">
                                            <div class="flex items-center justify-center gap-2">
                                                <button onclick="setAttendance('${st.id}', 'present')" class="px-3.5 py-1.5 rounded-xl font-bold transition ${status === 'present' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}">حاضر</button>
                                                <button onclick="setAttendance('${st.id}', 'absent')" class="px-3.5 py-1.5 rounded-xl font-bold transition ${status === 'absent' ? 'bg-red-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}">غائب</button>
                                                <button onclick="setAttendance('${st.id}', 'late')" class="px-3.5 py-1.5 rounded-xl font-bold transition ${status === 'late' ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}">متأخر</button>
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
}

window.setAttendance = async function(studentId, status) {
    if (!state.data.attendance[window._attDate]) state.data.attendance[window._attDate] = {};
    state.data.attendance[window._attDate][studentId] = status;
    await saveTeacherData(true);
    navigateTo('attendance');
};

window.markAllPresent = async function(classId) {
    if (!state.data.attendance[window._attDate]) state.data.attendance[window._attDate] = {};
    state.data.students.filter(s => s.classId === classId).forEach(st => {
        state.data.attendance[window._attDate][st.id] = 'present';
    });
    await saveTeacherData(false);
    navigateTo('attendance');
};

// ==========================================
// 5. الدرجات والاختبارات (Grades)
// ==========================================
function renderGrades(container) {
    const activeCls = state.selectedClassId === 'all' ? (state.data.classes[0]?.id || '') : state.selectedClassId;
    const classExams = state.data.exams.filter(e => e.classId === activeCls);
    if (!window._selectedExamId || !classExams.find(e => e.id === window._selectedExamId)) {
        window._selectedExamId = classExams[0]?.id || '';
    }
    const currentExam = classExams.find(e => e.id === window._selectedExamId);
    const students = state.data.students.filter(s => s.classId === activeCls);

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4 flex items-center gap-2">
                    <i data-lucide="file-plus" class="w-5 h-5 text-amber-500"></i>
                    <span>إضافة اختبار جديد</span>
                </h3>
                <form id="add-exam-form" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <select id="ex-class" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${state.data.classes.map(c => `<option value="${c.id}" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                    <input type="text" id="ex-title" required placeholder="اسم الاختبار (مثال: اختبار الشهر الثاني)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <input type="date" id="ex-date" required value="${new Date().toISOString().split('T')[0]}" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <input type="number" id="ex-max" required min="1" max="100" value="20" placeholder="الدرجة النهائية" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <button type="submit" class="py-2.5 px-4 rounded-xl gold-gradient text-white font-bold text-xs shadow">إضافة الاختبار</button>
                </form>
            </div>

            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-center">
                <div class="flex flex-wrap gap-3 w-full sm:w-auto">
                    <select onchange="state.selectedClassId=this.value; updateGlobalClassSelect(); navigateTo('grades');" class="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${state.data.classes.map(c => `<option value="${c.id}" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                    <select onchange="window._selectedExamId=this.value; navigateTo('grades');" class="px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-300">
                        ${classExams.length === 0 ? '<option value="">لا توجد اختبارات لهذا الفصل</option>' : classExams.map(e => `<option value="${e.id}" ${currentExam?.id === e.id ? 'selected' : ''}>${e.title} (${e.maxScore} درجة)</option>`).join('')}
                    </select>
                </div>
                ${currentExam ? `<span class="text-xs font-bold text-slate-500">تاريخ الاختبار: ${currentExam.date}</span>` : ''}
            </div>

            ${currentExam ? `
                <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-right">
                            <thead class="bg-slate-50 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                                <tr>
                                    <th class="p-4 font-bold">الطالب</th>
                                    <th class="p-4 font-bold text-center">الدرجة (من ${currentExam.maxScore})</th>
                                    <th class="p-4 font-bold text-center">النسبة المئوية</th>
                                    <th class="p-4 font-bold text-center">التقدير</th>
                                    <th class="p-4 font-bold text-center">المعدل العام للطالب</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                ${students.map(st => {
                                    const score = currentExam.scores[st.id] ?? '';
                                    const pct = score !== '' ? Math.round((Number(score) / Number(currentExam.maxScore)) * 100) : 0;
                                    const gradeInfo = score !== '' ? calculateGradeLabel(pct) : { label: 'لم يُرصد', color: 'text-slate-400 bg-slate-100', isWeak: false };
                                    const overallAvg = getStudentAverage(st.id);
                                    return `
                                        <tr class="${gradeInfo.isWeak ? 'bg-red-50/40 dark:bg-red-950/20' : ''}">
                                            <td class="p-4 font-bold text-slate-900 dark:text-white">${st.name}</td>
                                            <td class="p-4 text-center">
                                                <input type="number" min="0" max="${currentExam.maxScore}" value="${score}" onchange="updateExamScore('${currentExam.id}', '${st.id}', this.value)" class="w-20 px-2.5 py-1.5 rounded-xl text-center font-extrabold border ${gradeInfo.isWeak ? 'border-red-500 text-red-600 bg-red-50' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'}">
                                            </td>
                                            <td class="p-4 text-center font-bold ${gradeInfo.isWeak ? 'text-red-600' : ''}">${score !== '' ? pct + '%' : '-'}</td>
                                            <td class="p-4 text-center">
                                                <span class="px-3 py-1 rounded-full text-[11px] font-bold border ${gradeInfo.color}">${gradeInfo.label}</span>
                                            </td>
                                            <td class="p-4 text-center font-extrabold text-bayan-navy dark:text-amber-400">${overallAvg}%</td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            ` : ''}
        </div>
    `;

    document.getElementById('add-exam-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newExam = {
            id: 'ex_' + Date.now(),
            classId: document.getElementById('ex-class').value,
            title: document.getElementById('ex-title').value.trim(),
            date: document.getElementById('ex-date').value,
            maxScore: Number(document.getElementById('ex-max').value),
            scores: {}
        };
        state.data.exams.push(newExam);
        state.selectedClassId = newExam.classId;
        window._selectedExamId = newExam.id;
        await saveTeacherData(false);
        updateGlobalClassSelect();
        navigateTo('grades');
    });
}

window.updateExamScore = async function(examId, studentId, val) {
    const ex = state.data.exams.find(e => e.id === examId);
    if (!ex) return;
    ex.scores[studentId] = val === '' ? '' : Math.min(ex.maxScore, Math.max(0, Number(val)));
    await saveTeacherData(true);
    navigateTo('grades');
};

// ==========================================
// 6. الواجبات المنزلية (Homework)
// ==========================================
function renderHomework(container) {
    const activeCls = state.selectedClassId === 'all' ? (state.data.classes[0]?.id || '') : state.selectedClassId;
    const classHws = state.data.homeworks.filter(h => h.classId === activeCls);
    const students = state.data.students.filter(s => s.classId === activeCls);

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4 flex items-center gap-2">
                    <i data-lucide="plus-square" class="w-5 h-5 text-amber-500"></i>
                    <span>إضافة واجب منزلي جديد</span>
                </h3>
                <form id="add-hw-form" class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <select id="hw-class" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${state.data.classes.map(c => `<option value="${c.id}" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                    <input type="text" id="hw-title" required placeholder="عنوان الواجب" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <input type="date" id="hw-due" required value="${new Date().toISOString().split('T')[0]}" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    <button type="submit" class="py-2.5 px-4 rounded-xl gold-gradient text-white font-bold text-xs shadow">نشر الواجب</button>
                </form>
            </div>

            <div class="flex items-center gap-3">
                <span class="text-xs font-bold">عرض واجبات فصل:</span>
                <select onchange="state.selectedClassId=this.value; updateGlobalClassSelect(); navigateTo('homework');" class="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    ${state.data.classes.map(c => `<option value="${c.id}" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                </select>
            </div>

            <div class="space-y-6">
                ${classHws.map(hw => {
                    const submittedCount = students.filter(s => hw.submissions[s.id]).length;
                    const rate = students.length > 0 ? Math.round((submittedCount / students.length) * 100) : 0;
                    return `
                        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                                <div>
                                    <h4 class="font-extrabold text-sm text-bayan-navy dark:text-white">${hw.title}</h4>
                                    <p class="text-xs text-slate-500 mt-0.5">موعد التسليم: <span class="font-bold text-amber-600">${hw.dueDate}</span></p>
                                </div>
                                <div class="flex items-center gap-3">
                                    <div class="text-left">
                                        <span class="text-xs font-extrabold text-emerald-600">نسبة التسليم: ${rate}%</span>
                                        <div class="w-32 h-2 bg-slate-100 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                                            <div class="h-full bg-emerald-500" style="width: ${rate}%"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4">
                                ${students.map(st => {
                                    const done = !!hw.submissions[st.id];
                                    return `
                                        <button onclick="toggleHomework('${hw.id}', '${st.id}')" class="flex items-center justify-between p-3 rounded-xl border text-xs font-bold transition ${
                                            done 
                                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' 
                                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                                        }">
                                            <span>${st.name}</span>
                                            <span class="px-2.5 py-0.5 rounded-lg text-[11px] ${done ? 'bg-emerald-600 text-white' : 'bg-red-100 text-red-600 dark:bg-red-950'}">
                                                ${done ? 'سلّم ✓' : 'لم يُسلّم'}
                                            </span>
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    document.getElementById('add-hw-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.homeworks.unshift({
            id: 'hw_' + Date.now(),
            classId: document.getElementById('hw-class').value,
            title: document.getElementById('hw-title').value.trim(),
            dueDate: document.getElementById('hw-due').value,
            submissions: {}
        });
        await saveTeacherData(false);
        navigateTo('homework');
    });
}

window.toggleHomework = async function(hwId, studentId) {
    const hw = state.data.homeworks.find(h => h.id === hwId);
    if (!hw) return;
    hw.submissions[studentId] = !hw.submissions[studentId];
    await saveTeacherData(true);
    navigateTo('homework');
};

// ==========================================
// 7. السلوك والنقاط (Behavior & Points)
// ==========================================
function renderBehavior(container) {
    const activeCls = state.selectedClassId === 'all' ? (state.data.classes[0]?.id || '') : state.selectedClassId;
    const students = state.data.students.filter(s => s.classId === activeCls);

    container.innerHTML = `
        <div class="space-y-6">
            <div class="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div class="flex items-center gap-3">
                    <span class="text-xs font-bold">الفصل:</span>
                    <select onchange="state.selectedClassId=this.value; updateGlobalClassSelect(); navigateTo('behavior');" class="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${state.data.classes.map(c => `<option value="${c.id}" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                </div>
                <span class="text-xs text-slate-500">اضغط لمنح نقاط تعزيزية أو خصم نقاط</span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${students.map(st => {
                    const totalPts = getStudentBehaviorPoints(st.id);
                    const logs = state.data.behaviorLogs.filter(l => l.studentId === st.id).slice(-3).reverse();
                    return `
                        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div class="flex items-center justify-between mb-3">
                                <h4 class="font-extrabold text-sm text-slate-900 dark:text-white">${st.name}</h4>
                                <span class="px-3 py-1 rounded-full text-xs font-extrabold ${totalPts >= 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300' : 'bg-red-100 text-red-700'}">
                                    الرصيد: ${totalPts} نقطة
                                </span>
                            </div>

                            <div class="flex flex-wrap gap-1.5 mb-3">
                                <button onclick="addBehaviorPoint('${st.id}', '${st.classId}', 3, 'مشاركة متميزة')" class="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold transition">+3 مشاركة</button>
                                <button onclick="addBehaviorPoint('${st.id}', '${st.classId}', 3, 'تعاون مع الزملاء')" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white dark:bg-blue-950/60 dark:text-blue-300 text-[11px] font-bold transition">+3 تعاون</button>
                                <button onclick="addBehaviorPoint('${st.id}', '${st.classId}', 5, 'تميز وإبداع')" class="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white dark:bg-amber-950/60 dark:text-amber-300 text-[11px] font-bold transition">+5 تميز</button>
                                <button onclick="addBehaviorPoint('${st.id}', '${st.classId}', -2, 'إزعاج في الحصة')" class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-700 hover:text-white dark:bg-red-950/60 dark:text-red-300 text-[11px] font-bold transition">-2 إزعاج</button>
                                <button onclick="addBehaviorPoint('${st.id}', '${st.classId}', -2, 'عدم إحضار الأدوات')" class="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-600 text-orange-700 hover:text-white dark:bg-orange-950/60 dark:text-orange-300 text-[11px] font-bold transition">-2 أدوات</button>
                            </div>

                            <div class="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl space-y-1">
                                <p class="text-[10px] font-bold text-slate-400">آخر السجلات:</p>
                                ${logs.length === 0 ? '<p class="text-[11px] text-slate-400">لا توجد ملاحظات مسجلة</p>' : logs.map(l => `
                                    <div class="flex justify-between text-[11px]">
                                        <span class="text-slate-700 dark:text-slate-300">${l.reason} <span class="text-slate-400">(${l.date})</span></span>
                                        <span class="font-bold ${l.points > 0 ? 'text-emerald-600' : 'text-red-600'}">${l.points > 0 ? '+' + l.points : l.points}</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;
}

window.addBehaviorPoint = async function(studentId, classId, points, reason) {
    state.data.behaviorLogs.push({
        id: 'bh_' + Date.now(),
        studentId,
        classId,
        type: points > 0 ? 'positive' : 'negative',
        points,
        reason,
        date: new Date().toISOString().split('T')[0]
    });
    await saveTeacherData(true);
    showToast(`تم تسجيل (${points > 0 ? '+' + points : points}) ${reason}`, points > 0 ? 'success' : 'warning');
    navigateTo('behavior');
};

// ==========================================
// 8. لوحة الشرف (Leaderboard)
// ==========================================
function renderLeaderboard(container) {
    if (!window._lbPeriod) window._lbPeriod = 'term';
    const activeCls = state.selectedClassId === 'all' ? (state.data.classes[0]?.id || '') : state.selectedClassId;
    const students = state.data.students.filter(s => s.classId === activeCls);

    const ranked = students.map(st => {
        const avg = getStudentAverage(st.id);
        const pts = getStudentBehaviorPoints(st.id, window._lbPeriod === 'month');
        const totalScore = avg + (pts * 2);
        return { ...st, avg, pts, totalScore };
    }).sort((a, b) => b.totalScore - a.totalScore).slice(0, 5);

    const medals = [
        { bg: 'from-amber-400 via-yellow-500 to-amber-600', badge: '🥇 المركز الأول (ذهبية)', ring: 'ring-4 ring-amber-400/50' },
        { bg: 'from-slate-300 via-slate-400 to-slate-500', badge: '🥈 المركز الثاني (فضية)', ring: 'ring-4 ring-slate-300/50' },
        { bg: 'from-orange-400 via-amber-700 to-orange-800', badge: '🥉 المركز الثالث (برونزية)', ring: 'ring-4 ring-orange-400/50' },
        { bg: 'from-blue-600 to-bayan-navy', badge: '⭐ المركز الرابع', ring: '' },
        { bg: 'from-blue-600 to-bayan-navy', badge: '⭐ المركز الخامس', ring: '' }
    ];

    container.innerHTML = `
        <div class="space-y-6">
            <div class="navy-gradient p-6 rounded-3xl text-white flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl relative overflow-hidden">
                <div class="relative z-10">
                    <span class="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/30">لوحة التميز والإبداع</span>
                    <h3 class="text-2xl font-extrabold mt-2">فرسان البيان المتفوقون</h3>
                    <p class="text-xs text-slate-300 mt-1">الترتيب بناءً على التحصيل الدراسي ونقاط السلوك الإيجابي</p>
                </div>

                <div class="flex flex-wrap items-center gap-3 relative z-10">
                    <select onchange="state.selectedClassId=this.value; updateGlobalClassSelect(); navigateTo('leaderboard');" class="px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold focus:outline-none">
                        ${state.data.classes.map(c => `<option value="${c.id}" class="text-slate-900" ${activeCls === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>

                    <div class="flex bg-black/30 p-1 rounded-xl">
                        <button onclick="window._lbPeriod='month'; navigateTo('leaderboard');" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${window._lbPeriod === 'month' ? 'bg-amber-500 text-white' : 'text-slate-300'}">ترتيب الشهر</button>
                        <button onclick="window._lbPeriod='term'; navigateTo('leaderboard');" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${window._lbPeriod === 'term' ? 'bg-amber-500 text-white' : 'text-slate-300'}">ترتيب الترم</button>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                ${ranked.map((st, idx) => {
                    const m = medals[idx];
                    return `
                        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-md text-center relative overflow-hidden ${idx === 0 ? 'lg:col-span-3 max-w-xl mx-auto w-full border-amber-400' : ''}">
                            <div class="w-16 h-16 mx-auto rounded-full bg-gradient-to-br ${m.bg} ${m.ring} text-white font-extrabold text-2xl flex items-center justify-center shadow-lg mb-3">
                                ${idx + 1}
                            </div>
                            <span class="inline-block px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-extrabold mb-2">${m.badge}</span>
                            <h4 class="text-lg font-extrabold text-slate-900 dark:text-white">${st.name}</h4>
                            <div class="mt-4 grid grid-cols-3 gap-2 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                                <div>
                                    <span class="text-slate-400 block text-[11px]">المعدل</span>
                                    <span class="font-extrabold text-bayan-blue dark:text-blue-400">${st.avg}%</span>
                                </div>
                                <div>
                                    <span class="text-slate-400 block text-[11px]">نقاط السلوك</span>
                                    <span class="font-extrabold text-amber-600">+${st.pts}</span>
                                </div>
                                <div>
                                    <span class="text-slate-400 block text-[11px]">مجموع التميز</span>
                                    <span class="font-extrabold text-emerald-600">${st.totalScore}</span>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;
}

// ==========================================
// 9. الجدول والتقويم (Schedule & Calendar)
// ==========================================
function renderSchedule(container) {
    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
    const events = [
        ...state.data.exams.map(e => ({ date: e.date, title: `اختبار: ${e.title}`, type: 'exam', classId: e.classId })),
        ...state.data.homeworks.map(h => ({ date: h.dueDate, title: `تسليم واجب: ${h.title}`, type: 'hw', classId: h.classId }))
    ].sort((a, b) => a.date.localeCompare(b.date));

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4">إضافة حصة إلى الجدول الأسبوعي</h3>
                <form id="add-sch-form" class="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    <select id="sch-day" class="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${days.map(d => `<option value="${d}">${d}</option>`).join('')}
                    </select>
                    <input type="text" id="sch-period" required placeholder="الحصة والوقت (مثال: الحصة 2 - 09:30)" class="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <select id="sch-class" class="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${state.data.classes.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                    </select>
                    <input type="text" id="sch-room" placeholder="القاعة (مثال: 102)" class="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <button type="submit" class="py-2.5 px-4 rounded-xl gold-gradient text-white font-bold text-xs">إضافة للجدول</button>
                </form>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
                ${days.map(day => {
                    const daySlots = state.data.schedule.filter(s => s.day === day);
                    return `
                        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                            <div class="navy-gradient text-white p-3 text-center font-bold text-sm">${day}</div>
                            <div class="p-3 space-y-2.5 min-h-[160px]">
                                ${daySlots.length === 0 ? '<p class="text-[11px] text-slate-400 text-center py-6">لا توجد حصص</p>' : daySlots.map(slot => {
                                    const cls = state.data.classes.find(c => c.id === slot.classId);
                                    return `
                                        <div class="p-3 rounded-xl bg-amber-50/70 dark:bg-slate-800 border border-amber-200/70 dark:border-slate-700 relative group">
                                            <button onclick="deleteScheduleSlot('${slot.id}')" class="hidden group-hover:block absolute left-2 top-2 text-red-500"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
                                            <span class="text-[10px] font-extrabold text-amber-600 block">${slot.period}</span>
                                            <p class="font-bold text-xs text-slate-900 dark:text-white mt-0.5">${cls ? cls.name : ''}</p>
                                            <span class="text-[10px] text-slate-500">${cls ? cls.subject : ''} • ${slot.room}</span>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>

            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4 flex items-center gap-2">
                    <i data-lucide="calendar" class="w-5 h-5 text-amber-500"></i>
                    <span>التقويم الأكاديمي (مواعيد الاختبارات وتسليم الواجبات)</span>
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    ${events.map(ev => {
                        const cls = state.data.classes.find(c => c.id === ev.classId);
                        const isExam = ev.type === 'exam';
                        return `
                            <div class="p-3.5 rounded-xl border flex items-center justify-between ${isExam ? 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900' : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'}">
                                <div>
                                    <span class="text-[10px] font-bold px-2 py-0.5 rounded ${isExam ? 'bg-bayan-navy text-white' : 'bg-amber-500 text-white'}">${isExam ? 'اختبار' : 'واجب'}</span>
                                    <h4 class="font-bold text-xs text-slate-900 dark:text-white mt-1.5">${ev.title}</h4>
                                    <p class="text-[11px] text-slate-500">${cls ? cls.name : ''}</p>
                                </div>
                                <span class="text-xs font-extrabold text-slate-700 dark:text-slate-300">${ev.date}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;

    document.getElementById('add-sch-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.schedule.push({
            id: 'sch_' + Date.now(),
            day: document.getElementById('sch-day').value,
            period: document.getElementById('sch-period').value.trim(),
            classId: document.getElementById('sch-class').value,
            room: document.getElementById('sch-room').value.trim() || 'قاعة عامة'
        });
        await saveTeacherData(false);
        navigateTo('schedule');
    });
}

window.deleteScheduleSlot = async function(id) {
    state.data.schedule = state.data.schedule.filter(s => s.id !== id);
    await saveTeacherData(true);
    navigateTo('schedule');
};

// ==========================================
// 10. تحضير الدروس (Lesson Plans)
// ==========================================
function renderLessons(container) {
    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4 flex items-center gap-2">
                    <i data-lucide="book-open-check" class="w-5 h-5 text-amber-500"></i>
                    <span>إعداد خطة تحضير درس جديدة</span>
                </h3>
                <form id="add-lesson-form" class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input type="text" id="lp-title" required placeholder="عنوان الدرس" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <select id="lp-class" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            ${state.data.classes.map(c => `<option value="${c.id}">${c.name} - ${c.subject}</option>`).join('')}
                        </select>
                        <input type="date" id="lp-date" required value="${new Date().toISOString().split('T')[0]}" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <textarea id="lp-obj" rows="2" required placeholder="الأهداف التعليمية للدرس..." class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"></textarea>
                        <textarea id="lp-act" rows="2" required placeholder="الأنشطة واستراتيجيات التعلم..." class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"></textarea>
                        <input type="text" id="lp-tools" placeholder="الوسائل التعليمية المستخدمة" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                        <input type="text" id="lp-eval" placeholder="أسلوب التقييم والغلق" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    </div>
                    <button type="submit" class="py-2.5 px-6 rounded-xl gold-gradient text-white font-bold text-xs shadow">حفظ خطة الدرس</button>
                </form>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                ${state.data.lessonPlans.map(lp => {
                    const cls = state.data.classes.find(c => c.id === lp.classId);
                    return `
                        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                            <div class="flex justify-between items-start border-b border-slate-100 dark:border-slate-800 pb-3">
                                <div>
                                    <span class="px-2.5 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-bold">${cls ? cls.name : ''} • ${lp.date}</span>
                                    <h4 class="font-extrabold text-sm text-bayan-navy dark:text-white mt-1.5">${lp.title}</h4>
                                </div>
                                <button onclick="deleteLessonPlan('${lp.id}')" class="text-slate-400 hover:text-red-500"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                            </div>
                            <div class="text-xs space-y-2 text-slate-600 dark:text-slate-300">
                                <p><strong class="text-bayan-navy dark:text-amber-400">الأهداف:</strong> ${lp.objectives}</p>
                                <p><strong class="text-bayan-navy dark:text-amber-400">الأنشطة:</strong> ${lp.activities}</p>
                                <p><strong class="text-bayan-navy dark:text-amber-400">الوسائل:</strong> ${lp.tools}</p>
                                <p><strong class="text-bayan-navy dark:text-amber-400">التقييم:</strong> ${lp.assessment}</p>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    document.getElementById('add-lesson-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.lessonPlans.unshift({
            id: 'lp_' + Date.now(),
            title: document.getElementById('lp-title').value.trim(),
            classId: document.getElementById('lp-class').value,
            date: document.getElementById('lp-date').value,
            objectives: document.getElementById('lp-obj').value.trim(),
            activities: document.getElementById('lp-act').value.trim(),
            tools: document.getElementById('lp-tools').value.trim(),
            assessment: document.getElementById('lp-eval').value.trim()
        });
        await saveTeacherData(false);
        navigateTo('lessons');
    });
}

window.deleteLessonPlan = async function(id) {
    state.data.lessonPlans = state.data.lessonPlans.filter(l => l.id !== id);
    await saveTeacherData(true);
    navigateTo('lessons');
};

// ==========================================
// 11. بنك الأسئلة (Question Bank)
// ==========================================
function renderQuestions(container) {
    const typeLabels = { mcq: 'اختيار من متعدد', tf: 'صح وخطأ', essay: 'مقالي' };

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <h3 class="font-bold text-base text-bayan-navy dark:text-white">إضافة سؤال جديد إلى البنك</h3>
                    <button onclick="generatePrintableExam()" class="py-2.5 px-5 rounded-xl navy-gradient text-amber-300 font-bold text-xs shadow-lg flex items-center gap-2 hover:opacity-95 transition">
                        <i data-lucide="printer" class="w-4 h-4"></i>
                        <span>توليد ورقة اختبار عشوائية للطباعة + نموذج الإجابة</span>
                    </button>
                </div>

                <form id="add-q-form" class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input type="text" id="q-lesson" required placeholder="اسم الدرس / الوحدة" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <select id="q-type" onchange="toggleQOptions(this.value)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            <option value="mcq">اختيار من متعدد</option>
                            <option value="tf">صح وخطأ</option>
                            <option value="essay">سؤال مقالي</option>
                        </select>
                        <select id="q-diff" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            <option value="سهل">سهل</option>
                            <option value="متوسط">متوسط</option>
                            <option value="صعب">صعب</option>
                        </select>
                    </div>
                    <input type="text" id="q-text" required placeholder="نص السؤال..." class="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    <div id="q-mcq-box" class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <input type="text" id="q-opt1" placeholder="الخيار 1" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                        <input type="text" id="q-opt2" placeholder="الخيار 2" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                        <input type="text" id="q-opt3" placeholder="الخيار 3" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                        <input type="text" id="q-opt4" placeholder="الخيار 4" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    </div>
                    <input type="text" id="q-ans" required placeholder="الإجابة النموذجية الصحيحة" class="w-full px-4 py-2.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
                    <button type="submit" class="py-2.5 px-6 rounded-xl gold-gradient text-white font-bold text-xs shadow">حفظ السؤال</button>
                </form>
            </div>

            <div class="space-y-3">
                ${state.data.questions.map((q, idx) => `
                    <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <div class="flex flex-wrap items-center gap-2 mb-1.5">
                                <span class="px-2.5 py-0.5 rounded-md bg-bayan-navy text-white text-[10px] font-bold">${typeLabels[q.type]}</span>
                                <span class="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">${q.lesson}</span>
                                <span class="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">الصعوبة: ${q.difficulty}</span>
                            </div>
                            <p class="font-bold text-xs text-slate-900 dark:text-white">${idx + 1}. ${q.text}</p>
                            <p class="text-[11px] text-emerald-600 font-bold mt-1">الإجابة: ${q.answer}</p>
                        </div>
                        <button onclick="deleteQuestion('${q.id}')" class="text-slate-400 hover:text-red-500 self-end sm:self-center"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    document.getElementById('add-q-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const type = document.getElementById('q-type').value;
        let options = [];
        if (type === 'mcq') {
            options = ['q-opt1', 'q-opt2', 'q-opt3', 'q-opt4'].map(id => document.getElementById(id).value.trim()).filter(Boolean);
        } else if (type === 'tf') {
            options = ['صح', 'خطأ'];
        }
        state.data.questions.unshift({
            id: 'q_' + Date.now(),
            lesson: document.getElementById('q-lesson').value.trim(),
            type,
            difficulty: document.getElementById('q-diff').value,
            text: document.getElementById('q-text').value.trim(),
            options,
            answer: document.getElementById('q-ans').value.trim()
        });
        await saveTeacherData(false);
        navigateTo('questions');
    });
}

window.toggleQOptions = function(type) {
    const box = document.getElementById('q-mcq-box');
    box.style.display = type === 'mcq' ? 'grid' : 'none';
};

window.deleteQuestion = async function(id) {
    state.data.questions = state.data.questions.filter(q => q.id !== id);
    await saveTeacherData(true);
    navigateTo('questions');
};

window.generatePrintableExam = function() {
    const shuffled = [...state.data.questions].sort(() => 0.5 - Math.random()).slice(0, 6);
    const p = state.data.profile;
    const printArea = document.getElementById('print-area');
    printArea.classList.remove('hidden');

    printArea.innerHTML = `
        <div dir="rtl" style="font-family: 'Cairo', sans-serif; color: #000; padding: 20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid #0F2544; padding-bottom: 12px; margin-bottom: 20px;">
                <div>
                    <h2 style="margin:0; font-size:20px; color:#0F2544;">${p.schoolName}</h2>
                    <p style="margin:4px 0 0; font-size:13px;">المعلم: ${p.teacherName} • اختبار تقويمي</p>
                </div>
                <div style="text-align:left; font-size:13px;">
                    <p style="margin:0;">اسم الطالب: ........................................</p>
                    <p style="margin:4px 0 0;">التاريخ: ${new Date().toISOString().split('T')[0]}</p>
                </div>
            </div>

            <h3 style="text-align:center; background:#f1f5f9; padding:8px; border-radius:8px; margin-bottom:20px;">ورقة الأسئلة</h3>
            <div>
                ${shuffled.map((q, i) => `
                    <div style="margin-bottom:18px; border-bottom:1px dashed #cbd5e1; padding-bottom:12px;">
                        <p style="font-weight:bold; font-size:14px; margin-bottom:8px;">س${i + 1}: ${q.text}</p>
                        ${q.type === 'mcq' ? `<div style="display:flex; gap:20px; font-size:13px;">${q.options.map(o => `<span>▢ ${o}</span>`).join('')}</div>` : ''}
                        ${q.type === 'tf' ? `<div style="font-size:13px;">▢ صح &nbsp;&nbsp;&nbsp;&nbsp; ▢ خطأ</div>` : ''}
                        ${q.type === 'essay' ? `<div style="height:50px; border:1px solid #cbd5e1; border-radius:6px; margin-top:6px;"></div>` : ''}
                    </div>
                `).join('')}
            </div>

            <div style="page-break-before: always; margin-top: 40px; border-top: 3px solid #D97706; padding-top: 20px;">
                <h3 style="text-align:center; color:#0F2544;">نموذج الإجابة للمعلم</h3>
                ${shuffled.map((q, i) => `
                    <p style="font-size:13px; margin-bottom:8px;"><strong>س${i + 1}:</strong> ${q.answer}</p>
                `).join('')}
            </div>
        </div>
    `;

    window.print();
    setTimeout(() => printArea.classList.add('hidden'), 500);
};

// ==========================================
// 12. تقرير الطالب (Student Report)
// ==========================================
function renderReports(container, preselectedStudentId = null) {
    if (preselectedStudentId) window._reportStudentId = preselectedStudentId;
    if (!window._reportStudentId || !state.data.students.find(s => s.id === window._reportStudentId)) {
        window._reportStudentId = state.data.students[0]?.id || '';
    }

    const st = state.data.students.find(s => s.id === window._reportStudentId);
    if (!st) {
        container.innerHTML = '<p class="text-sm text-slate-500">لا يوجد طلاب لعرض تقاريرهم.</p>';
        return;
    }

    const cls = state.data.classes.find(c => c.id === st.classId);
    const avg = getStudentAverage(st.id);
    const grade = calculateGradeLabel(avg);
    const abs = getStudentAbsenceCount(st.id);
    const pts = getStudentBehaviorPoints(st.id);
    const exams = state.data.exams.filter(e => e.classId === st.classId);

    const waText = `السلام عليكم ولي أمر الطالب/ة (${st.name}) المحترم،
نود مشاركتكم ملخص تقرير الأداء من (${state.data.profile.schoolName}):
- الفصل: ${cls ? cls.name : ''}
- المعدل الدراسي: ${avg}% (${grade.label})
- أيام الغياب: ${abs} أيام
- نقاط السلوك والتميز: ${pts} نقطة
- ملاحظة المعلم: ${st.notes || 'مستوى متميز، نتمنى له دوام التفوق.'}
مع تحيات المعلم/ة: ${state.data.profile.teacherName}`;

    const waUrl = `https://wa.me/${st.parentPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(waText)}`;

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                <div class="flex items-center gap-3 w-full md:w-auto">
                    <span class="text-xs font-bold whitespace-nowrap">اختر الطالب:</span>
                    <select onchange="window._reportStudentId=this.value; navigateTo('reports');" class="w-full md:w-72 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        ${state.data.students.map(s => {
                            const c = state.data.classes.find(x => x.id === s.classId);
                            return `<option value="${s.id}" ${s.id === st.id ? 'selected' : ''}>${s.name} (${c ? c.name : ''})</option>`;
                        }).join('')}
                    </select>
                </div>

                <div class="flex flex-wrap gap-2 w-full md:w-auto">
                    <a href="${waUrl}" target="_blank" class="flex-1 md:flex-none py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow transition">
                        <i data-lucide="send" class="w-4 h-4"></i>
                        <span>إرسال لولي الأمر (واتساب)</span>
                    </a>
                    <button onclick="printStudentReportPDF('${st.id}')" class="flex-1 md:flex-none py-2.5 px-4 rounded-xl navy-gradient text-amber-300 font-bold text-xs flex items-center justify-center gap-2 shadow transition">
                        <i data-lucide="printer" class="w-4 h-4"></i>
                        <span>طباعة التقرير PDF</span>
                    </button>
                </div>
            </div>

            <div class="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                    <div class="flex items-center gap-4">
                        <div class="w-16 h-16 rounded-2xl gold-gradient text-white font-extrabold text-2xl flex items-center justify-center shadow-lg">
                            ${st.name.charAt(0)}
                        </div>
                        <div>
                            <h3 class="text-xl font-extrabold text-bayan-navy dark:text-white">${st.name}</h3>
                            <p class="text-xs text-slate-500 mt-0.5">${cls ? cls.name + ' • ' + cls.subject : ''}</p>
                        </div>
                    </div>
                    <span class="px-4 py-1.5 rounded-full text-xs font-extrabold border ${grade.color} self-start sm:self-center">التقدير العام: ${grade.label} (${avg}%)</span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div class="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                        <p class="text-xs text-slate-500">المعدل الدراسي</p>
                        <p class="text-2xl font-extrabold text-bayan-blue dark:text-blue-400 mt-1">${avg}%</p>
                    </div>
                    <div class="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900">
                        <p class="text-xs text-slate-500">نقاط السلوك</p>
                        <p class="text-2xl font-extrabold text-amber-600 mt-1">+${pts} نقطة</p>
                    </div>
                    <div class="p-4 rounded-2xl ${abs > 3 ? 'bg-red-50 dark:bg-red-950/40 border-red-200' : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-100'} border">
                        <p class="text-xs text-slate-500">أيام الغياب</p>
                        <p class="text-2xl font-extrabold ${abs > 3 ? 'text-red-600' : 'text-emerald-600'} mt-1">${abs} أيام</p>
                    </div>
                </div>

                <div>
                    <h4 class="font-bold text-sm text-bayan-navy dark:text-white mb-3">الرسم البياني لتطور مستوى الطالب</h4>
                    <div class="h-56 w-full">
                        <canvas id="studentReportChart"></canvas>
                    </div>
                </div>
            </div>
        </div>
    `;

    const ctx = document.getElementById('studentReportChart');
    if (ctx) {
        const labels = exams.length > 0 ? exams.map(e => e.title) : ['تقييم عام'];
        const values = exams.length > 0 ? exams.map(e => {
            const sc = e.scores[st.id];
            return sc !== undefined ? Math.round((sc / e.maxScore) * 100) : 0;
        }) : [avg];

        new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'النسبة المئوية %',
                    data: values,
                    backgroundColor: ['#1E40AF', '#D97706', '#059669', '#7C3AED'],
                    borderRadius: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { min: 0, max: 100 } }
            }
        });
    }
}

window.printStudentReportPDF = function(studentId) {
    const st = state.data.students.find(s => s.id === studentId);
    const cls = state.data.classes.find(c => c.id === st.classId);
    const avg = getStudentAverage(st.id);
    const grade = calculateGradeLabel(avg);
    const abs = getStudentAbsenceCount(st.id);
    const pts = getStudentBehaviorPoints(st.id);
    const p = state.data.profile;

    const printArea = document.getElementById('print-area');
    printArea.classList.remove('hidden');
    printArea.innerHTML = `
        <div dir="rtl" style="font-family: 'Cairo', sans-serif; padding: 24px; border: 2px solid #D97706; border-radius: 16px;">
            <div style="text-align:center; border-bottom: 2px solid #0F2544; padding-bottom: 16px; margin-bottom: 20px;">
                <h1 style="margin:0; color:#0F2544;">${p.schoolName}</h1>
                <h3 style="margin:6px 0 0; color:#D97706;">تقرير متابعة أداء طالب</h3>
            </div>
            <p><strong>اسم الطالب:</strong> ${st.name}</p>
            <p><strong>الفصل والمادة:</strong> ${cls ? cls.name + ' - ' + cls.subject : ''}</p>
            <p><strong>المعدل الدراسي العام:</strong> ${avg}% (${grade.label})</p>
            <p><strong>إجمالي أيام الغياب:</strong> ${abs} أيام</p>
            <p><strong>رصيد نقاط السلوك والتميز:</strong> ${pts} نقطة</p>
            <p><strong>ملاحظات المعلم:</strong> ${st.notes || 'مستوى جيد جداً.'}</p>
            <div style="margin-top:40px; display:flex; justify-content:space-between;">
                <span>توقيع المعلم: ${p.teacherName}</span>
                <span>التاريخ: ${new Date().toISOString().split('T')[0]}</span>
            </div>
        </div>
    `;
    window.print();
    setTimeout(() => printArea.classList.add('hidden'), 500);
};

// ==========================================
// 13. الإعلانات (Announcements)
// ==========================================
function renderAnnouncements(container) {
    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white mb-4 flex items-center gap-2">
                    <i data-lucide="megaphone" class="w-5 h-5 text-amber-500"></i>
                    <span>كتابة إعلان أو تنبيه للفصل</span>
                </h3>
                <form id="add-ann-form" class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input type="text" id="ann-title" required placeholder="عنوان الإعلان (مثال: موعد اختبار نهاية الوحدة)" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <select id="ann-class" class="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            <option value="all">جميع الفصول</option>
                            ${state.data.classes.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                        </select>
                    </div>
                    <textarea id="ann-body" rows="3" required placeholder="نص الرسالة الموجهة لأولياء الأمور والطلاب..." class="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"></textarea>
                    <button type="submit" class="py-2.5 px-6 rounded-xl gold-gradient text-white font-bold text-xs shadow">نشر الإعلان</button>
                </form>
            </div>

            <div class="space-y-4">
                ${state.data.announcements.map(ann => {
                    const cls = ann.classId === 'all' ? { name: 'جميع الفصول' } : state.data.classes.find(c => c.id === ann.classId);
                    const fullMsg = `*${ann.title}*\n(${cls ? cls.name : ''})\n\n${ann.body}\n\nمع تحيات: ${state.data.profile.teacherName} - ${state.data.profile.schoolName}`;
                    return `
                        <div class="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div class="flex justify-between items-start mb-2">
                                <div>
                                    <span class="px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-bayan-blue dark:text-blue-300 text-[11px] font-bold">${cls ? cls.name : ''} • ${ann.date}</span>
                                    <h4 class="font-extrabold text-sm text-slate-900 dark:text-white mt-1.5">${ann.title}</h4>
                                </div>
                                <div class="flex gap-2">
                                    <button onclick="copyAnnouncementText(\`${fullMsg.replace(/`/g, '')}\`)" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-white text-xs font-bold flex items-center gap-1.5 transition">
                                        <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                                        <span>نسخ</span>
                                    </button>
                                    <a href="https://wa.me/?text=${encodeURIComponent(fullMsg)}" target="_blank" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-700 transition">
                                        <i data-lucide="share-2" class="w-3.5 h-3.5"></i>
                                        <span>مشاركة واتساب</span>
                                    </a>
                                </div>
                            </div>
                            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-2">${ann.body}</p>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    document.getElementById('add-ann-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.announcements.unshift({
            id: 'ann_' + Date.now(),
            title: document.getElementById('ann-title').value.trim(),
            classId: document.getElementById('ann-class').value,
            body: document.getElementById('ann-body').value.trim(),
            date: new Date().toISOString().split('T')[0]
        });
        await saveTeacherData(false);
        navigateTo('announcements');
    });
}

window.copyAnnouncementText = function(text) {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    showToast('تم نسخ نص الإعلان إلى الحافظة!', 'success');
};

// ==========================================
// 14. الإعدادات وتصدير Excel (Settings)
// ==========================================
function renderSettings(container) {
    const p = state.data.profile;
    const s = p.gradingScale;

    container.innerHTML = `
        <div class="max-w-3xl mx-auto space-y-6">
            <form id="settings-form" class="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
                <h3 class="font-bold text-base text-bayan-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">بيانات المعلم والمدرسة</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-xs font-bold mb-1">اسم المعلم / المعلمة</label>
                        <input type="text" id="set-teacher" value="${p.teacherName}" required class="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    </div>
                    <div>
                        <label class="block text-xs font-bold mb-1">اسم المدرسة</label>
                        <input type="text" id="set-school" value="${p.schoolName}" required class="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    </div>
                </div>

                <h3 class="font-bold text-base text-bayan-navy dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3 pt-2">تعديل سلم التقديرات (الحد الأدنى للنسبة المئوية %)</h3>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-emerald-600 mb-1">ممتاز (من %)</label>
                        <input type="number" id="sc-exc" value="${s.excellent}" min="50" max="100" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-blue-600 mb-1">جيد جداً (من %)</label>
                        <input type="number" id="sc-vg" value="${s.veryGood}" min="40" max="99" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-amber-600 mb-1">جيد (من %)</label>
                        <input type="number" id="sc-good" value="${s.good}" min="30" max="90" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-600 mb-1">مقبول (من %)</label>
                        <input type="number" id="sc-pass" value="${s.pass}" min="10" max="80" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold">
                    </div>
                </div>

                <button type="submit" class="py-3 px-6 rounded-xl gold-gradient text-white font-bold text-xs shadow">حفظ الإعدادات</button>
            </form>

            <div class="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                    <h3 class="font-bold text-base text-bayan-navy dark:text-white">تصدير قاعدة البيانات كملف Excel</h3>
                    <p class="text-xs text-slate-500 mt-1">تحميل ملف Excel شامل يحتوي على بيانات الطلاب والدرجات والغياب ونقاط السلوك.</p>
                </div>
                <button onclick="exportAllToExcel()" class="w-full sm:w-auto py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow flex items-center justify-center gap-2 transition">
                    <i data-lucide="file-spreadsheet" class="w-4 h-4"></i>
                    <span>تصدير ملف Excel (.xlsx)</span>
                </button>
            </div>
        </div>
    `;

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.data.profile.teacherName = document.getElementById('set-teacher').value.trim();
        state.data.profile.schoolName = document.getElementById('set-school').value.trim();
        state.data.profile.gradingScale = {
            excellent: Number(document.getElementById('sc-exc').value),
            veryGood: Number(document.getElementById('sc-vg').value),
            good: Number(document.getElementById('sc-good').value),
            pass: Number(document.getElementById('sc-pass').value)
        };
        updateProfileUI();
        await saveTeacherData(false);
    });
}

window.exportAllToExcel = function() {
    if (typeof XLSX === 'undefined') {
        showToast('مكتبة التصدير قيد التحميل، حاول مجدداً', 'warning');
        return;
    }
    const wb = XLSX.utils.book_new();

    const studentsRows = state.data.students.map(st => {
        const cls = state.data.classes.find(c => c.id === st.classId);
        const avg = getStudentAverage(st.id);
        return {
            'اسم الطالب': st.name,
            'الفصل': cls ? cls.name : '',
            'المادة': cls ? cls.subject : '',
            'واتساب ولي الأمر': st.parentPhone,
            'المعدل الدراسي %': avg,
            'التقدير': calculateGradeLabel(avg).label,
            'أيام الغياب': getStudentAbsenceCount(st.id),
            'نقاط السلوك': getStudentBehaviorPoints(st.id),
            'ملاحظات': st.notes || ''
        };
    });
    const wsStudents = XLSX.utils.json_to_sheet(studentsRows);
    XLSX.utils.book_append_sheet(wb, wsStudents, 'الطلاب والنتائج');

    XLSX.writeFile(wb, `بيانات_منصة_البيان_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('تم تصدير ملف Excel بنجاح!', 'success');
};