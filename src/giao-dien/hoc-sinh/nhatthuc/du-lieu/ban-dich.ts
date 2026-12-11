/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MisconceptionItem, QuizQuestion } from '../kieu-du-lieu/mo-phong';

export const translations = {
  vi: {
    app_title: "Mô phỏng Nhật thực và Nguyệt thực",
    app_subtitle: "Khoa học tự nhiên 7 · Hiện tượng do bóng của thiên thể",
    tab_simulation: "Mô phỏng không gian",
    tab_observer: "Góc nhìn từ Trái Đất",
    tab_tilt: "Góc nghiêng quỹ đạo 5°",
    tab_misconceptions: "Hiểu lầm phổ biến",
    tab_quiz: "Trắc nghiệm kiến thức",

    solar_eclipse: "Nhật thực",
    lunar_eclipse: "Nguyệt thực",
    play: "Phát",
    pause: "Tạm dừng",
    speed: "Tốc độ",
    inclination: "Góc nghiêng quỹ đạo (5°)",
    inclination_ideal: "0° (Lý tưởng - Luôn thẳng hàng)",
    inclination_real: "5.14° (Thực tế - Nghiêng mặt phẳng)",
    step_backward: "Lùi một bước",
    step_forward: "Tiến một bước",
    reset_view: "Đặt lại góc nhìn",
    zoom_in: "Phóng to",
    zoom_out: "Thu nhỏ",
    fullscreen: "Toàn màn hình",
    exit_fullscreen: "Thoát toàn màn hình",
    drag_hint: "Kéo chuột để xoay 3D · Chuột phải để di chuyển · Cuộn để thu phóng",
    moon_scrub_hint: "Kéo trực tiếp Mặt Trăng trong không gian 3D hoặc dùng thanh trượt quỹ đạo",
    cam_overview: "Toàn cảnh 3D",
    cam_top: "Nhìn từ trên",
    cam_side: "Nhìn ngang (5°)",
    cam_earth_focus: "Cận cảnh Trái Đất",
    node_season_label: "Góc đường nút giao so với Mặt Trời",
    node_season_eclipse: "Mùa thực (Đường nút hướng về Mặt Trời — Có nhật/nguyệt thực)",
    node_season_miss: "Lệch điểm nút (Bóng trượt lên trên/xuống dưới — Không có thực)",
    sunlight_direction: "Ánh sáng Mặt Trời",

    sun: "Mặt Trời",
    earth: "Trái Đất",
    moon: "Mặt Trăng",
    umbra: "Vùng bóng tối (Umbra)",
    penumbra: "Vùng bóng nửa tối (Penumbra)",
    light_rays: "Tia sáng",
    orbit_path: "Đường quỹ đạo",
    labels: "Hiển thị nhãn",

    explanation_solar: "Nhật thực xảy ra khi Mặt Trăng nằm giữa Mặt Trời và Trái Đất (ngày Trăng non / Mùng 1 âm lịch). Mặt Trăng che khuất một phần hoặc toàn bộ Mặt Trời. Người đứng ở vùng bóng tối trên Trái Đất nhìn thấy Nhật thực toàn phần, người ở vùng bóng nửa tối nhìn thấy Nhật thực một phần.",
    explanation_lunar: "Nguyệt thực xảy ra khi Trái Đất nằm giữa Mặt Trời và Mặt Trăng (ngày Trăng tròn / Rằm 15 âm lịch). Trái Đất chắn chùm tia sáng Mặt Trời, tạo ra vùng bóng tối phía sau. Khi Mặt Trăng đi vào vùng bóng tối, nó chuyển sang màu đỏ gạch (Trăng Máu) do ánh sáng đỏ bị khúc xạ qua tầng khí quyển Trái Đất.",

    status_solar_align: "Mặt Trời — Mặt Trăng — Trái Đất (Nhật thực)",
    status_lunar_align: "Mặt Trời — Trái Đất — Mặt Trăng (Nguyệt thực)",
    status_no_eclipse: "Mặt Trăng không nằm trên đường nối Mặt Trời - Trái Đất (Không có thực)",
    status_inclined_miss_solar: "Do góc nghiêng 5.14°, bóng Mặt Trăng lệch qua phía trên/dưới Trái Đất (Không có nhật thực)",
    status_inclined_miss_lunar: "Do góc nghiêng 5.14°, Mặt Trăng đi lệch lên trên/xuống dưới bóng tối Trái Đất (Không có nguyệt thực)",

    observer_title: "Bầu trời nhìn từ mặt đất",
    observer_solar_totality: "Nhật thực toàn phần: Vành nhật hoa (Corona) lóe sáng rực rỡ, bầu trời tối như hoàng hôn, sao hiện ra giữa ban ngày!",
    observer_solar_partial: "Nhật thực một phần: Mặt Trăng như một 'miếng cắn' che khuất một phần đĩa sáng Mặt Trời.",
    observer_solar_diamond: "Hiệu ứng Vòng kim cương / Chuỗi hạt Baily: Chùm tia sáng cuối cùng le lói qua thung lũng của Mặt Trăng.",
    observer_solar_none: "Mặt Trời chói chang ban ngày bình thường.",
    observer_lunar_totality: "Nguyệt thực toàn phần (Mặt Trăng Máu): Mặt Trăng tối dần rồi rực lên sắc đỏ đồng ma mị do hiện tượng tán xạ Rayleigh qua khí quyển Trái Đất.",
    observer_lunar_partial: "Nguyệt thực một phần: Một phần đĩa Mặt Trăng bị bóng tối của Trái Đất che lấp hình vòng cung.",
    observer_lunar_none: "Trăng tròn bình thường tỏa ánh sáng bạc trong đêm.",
    safety_warning_title: "CẢNH BÁO AN TOÀN QUAN SÁT",
    safety_warning_body: "TUYỆT ĐỐI KHÔNG nhìn trực tiếp vào Mặt Trời bằng mắt thường, kính râm, phim X-quang hay ống nhòm thông thường! Bức xạ Mặt Trời có thể phá hủy võng mạc vĩnh viễn trong tích tắc. Chỉ sử dụng kính lọc chuyên dụng chuẩn ISO 12312-2 hoặc quan sát gián tiếp qua hộp lỗ kim (pinhole).",

    tilt_heading: "Bí mật góc nghiêng 5.14°: Vì sao không có thực hàng tháng?",
    tilt_desc: "Mặt phẳng quỹ đạo của Mặt Trăng (Bạch đạo) nghiêng khoảng 5,14° so với mặt phẳng quỹ đạo Trái Đất quanh Mặt Trời (Hoàng đạo). Hai mặt phẳng này chỉ cắt nhau tại hai điểm gọi là 'Điểm nút' (Nodes). Chỉ khi Trăng non hoặc Trăng tròn rơi trùng vào gần điểm nút thì 3 thiên thể mới thực sự thẳng hàng!",
    ecliptic_plane: "Mặt phẳng Hoàng đạo (Earth orbit)",
    lunar_plane: "Mặt phẳng Bạch đạo (Moon orbit, nghiêng ~5°)",
    ascending_node: "Điểm nút lên",
    descending_node: "Điểm nút xuống",
    line_of_nodes: "Đường nút giao (Line of nodes)",

    quiz_title: "Thử thách trắc nghiệm Khoa học tự nhiên 7",
    quiz_score: "Điểm số của bạn",
    quiz_restart: "Làm lại bài kiểm tra",
    quiz_correct: "Chính xác!",
    quiz_wrong: "Chưa chính xác",
    sgk_ref_label: "Trích xuất SGK KHTN 7",
  },
  en: {
    app_title: "Solar & Lunar Eclipses Simulation",
    app_subtitle: "Grade 7 Natural Science · Celestial Shadows Phenomenon",
    tab_simulation: "3D Space Simulation",
    tab_observer: "Earth Sky Observer",
    tab_tilt: "5° Orbit Inclination",
    tab_misconceptions: "Common Misconceptions",
    tab_quiz: "Knowledge Quiz",

    solar_eclipse: "Solar Eclipse",
    lunar_eclipse: "Lunar Eclipse",
    play: "Play",
    pause: "Pause",
    speed: "Speed",
    inclination: "Orbit Inclination (5°)",
    inclination_ideal: "0° (Ideal - Always aligned)",
    inclination_real: "5.14° (Real - Inclined plane)",
    step_backward: "Step backward",
    step_forward: "Step forward",
    reset_view: "Reset view",
    zoom_in: "Zoom in",
    zoom_out: "Zoom out",
    fullscreen: "Fullscreen",
    exit_fullscreen: "Exit fullscreen",
    drag_hint: "Drag to rotate 3D · Right-drag to pan · Scroll to zoom",
    moon_scrub_hint: "Drag the Moon directly in 3D space or use the orbital slider",
    cam_overview: "3D Overview",
    cam_top: "Top View",
    cam_side: "Side View (5°)",
    cam_earth_focus: "Earth Close-Up",
    node_season_label: "Line of Nodes Angle Relative to Sun",
    node_season_eclipse: "Eclipse Season (Nodes point toward Sun — Eclipses occur)",
    node_season_miss: "Off-Node Season (Shadows pass above/below — No eclipse)",
    sunlight_direction: "Sunlight Rays",

    sun: "Sun",
    earth: "Earth",
    moon: "Moon",
    umbra: "Umbra (Full Shadow)",
    penumbra: "Penumbra (Partial Shadow)",
    light_rays: "Light Rays",
    orbit_path: "Orbit Path",
    labels: "Show Labels",

    explanation_solar: "A solar eclipse occurs when the Moon passes between the Sun and Earth (at New Moon). The Moon blocks all or part of the Sun. Observers in the umbra experience a total solar eclipse, while observers in the penumbra see a partial solar eclipse.",
    explanation_lunar: "A lunar eclipse occurs when Earth is directly between the Sun and Moon (at Full Moon). Earth blocks sunlight, casting a conical shadow into space. When the Moon enters the umbra, it turns reddish (Blood Moon) because of sunlight scattered and bent through Earth's atmosphere.",

    status_solar_align: "Sun — Moon — Earth (Solar Eclipse)",
    status_lunar_align: "Sun — Earth — Moon (Lunar Eclipse)",
    status_no_eclipse: "The Moon is not aligned between the Sun and Earth (No Eclipse)",
    status_inclined_miss_solar: "Due to 5.14° tilt, Moon's shadow misses Earth above or below (No Solar Eclipse)",
    status_inclined_miss_lunar: "Due to 5.14° tilt, the Moon passes above or below Earth's shadow (No Lunar Eclipse)",

    observer_title: "Sky View From Earth Ground",
    observer_solar_totality: "Total Solar Eclipse: The glowing Solar Corona radiates white streamers, sky darkens into dusk, and stars appear in daytime!",
    observer_solar_partial: "Partial Solar Eclipse: The Moon looks like a silhouette taking a bite out of the Sun's disk.",
    observer_solar_diamond: "Diamond Ring Effect / Baily's Beads: The last beam of sunlight shining through lunar valleys.",
    observer_solar_none: "Normal bright daytime Sun.",
    observer_lunar_totality: "Total Lunar Eclipse (Blood Moon): The Moon turns deep coppery red due to Rayleigh scattering through Earth's atmosphere.",
    observer_lunar_partial: "Partial Lunar Eclipse: Part of the Moon's face is obscured by Earth's curved shadow.",
    observer_lunar_none: "Normal full moon shining silver in the night sky.",
    safety_warning_title: "SOLAR EYE SAFETY WARNING",
    safety_warning_body: "NEVER look directly at the Sun with the naked eye, sunglasses, exposed film, or unverified filters! Sunlight will cause permanent retinal burns within seconds. Only use certified ISO 12312-2 solar eclipse glasses or indirect pinhole projection.",

    tilt_heading: "The 5.14° Orbit Secret: Why Don't Eclipses Occur Every Month?",
    tilt_desc: "The Moon's orbital plane is inclined by ~5.14° relative to Earth's ecliptic plane around the Sun. They only intersect at two points called 'Nodes'. An eclipse can ONLY happen when New Moon or Full Moon falls near an orbital node!",
    ecliptic_plane: "Ecliptic Plane (Earth orbit)",
    lunar_plane: "Lunar Plane (Moon orbit, ~5° tilt)",
    ascending_node: "Ascending Node",
    descending_node: "Descending Node",
    line_of_nodes: "Line of Nodes",

    quiz_title: "Grade 7 Natural Science Quiz",
    quiz_score: "Your Score",
    quiz_restart: "Restart Quiz",
    quiz_correct: "Correct!",
    quiz_wrong: "Incorrect",
    sgk_ref_label: "SGK KHTN 7 Reference",
  }
};

export const misconceptionsData: Record<'vi' | 'en', MisconceptionItem[]> = {
  vi: [
    {
      id: "monthly_eclipse",
      myth: "Tháng nào cũng có nhật thực vào mùng 1 và nguyệt thực vào rằm 15.",
      fact: "Mỗi năm chỉ có từ 4 đến 7 lần nhật thực và nguyệt thực trên toàn Trái Đất.",
      detail: "Mặt phẳng quỹ đạo của Mặt Trăng nghiêng khoảng 5° so với mặt phẳng quỹ đạo của Trái Đất (Hoàng đạo). Hầu hết các tháng, bóng của Mặt Trăng hoặc Trái Đất bị chếch lên trên hoặc xuống dưới vào khoảng không vũ trụ, không cắt trúng thiên thể còn lại.",
      recommendation: "Hãy bật tùy chọn 'Góc nghiêng quỹ đạo 5°' trong mô phỏng để quan sát bóng bị lệch."
    },
    {
      id: "sunglasses_safety",
      myth: "Có thể đeo kính râm đen hoặc chồng 2-3 lớp kính râm để ngắm nhật thực.",
      fact: "Cực kỳ nguy hiểm! Kính râm thông thường không ngăn được tia tử ngoại (UV) và hồng ngoại (IR).",
      detail: "Đeo kính râm làm đồng tử mắt giãn rộng hơn, khiến năng lượng bức xạ độc hại đi vào võng mạc nhiều hơn, gây mù lòa hoặc bỏng điểm vàng (retinopathy) mà không cảm thấy đau đớn ngay lúc đó.",
      recommendation: "Bắt buộc dùng kính quan sát nhật thực đạt chuẩn quốc tế ISO 12312-2 hoặc quan sát gián tiếp qua lỗ kim."
    },
    {
      id: "pitch_black_moon",
      myth: "Trong nguyệt thực toàn phần, Mặt Trăng biến mất hoàn toàn đen kịt như tắt đèn.",
      fact: "Mặt Trăng không biến mất mà phát ra sắc đỏ đồng hoặc cam sẫm (hiện tượng Trăng Máu).",
      detail: "Dù Trái Đất che khuất hoàn toàn ánh sáng trực tiếp, khí quyển Trái Đất vẫn bẻ cong (khúc xạ) ánh sáng đỏ của Mặt Trời vòng qua rìa Trái Đất và chiếu tới Mặt Trăng. Đây là tổng hợp của toàn bộ hoàng hôn và bình minh trên Trái Đất tại thời điểm đó!",
      recommendation: "Xem tab 'Góc nhìn từ Trái Đất' ở chế độ Nguyệt thực để chiêm ngưỡng sắc đỏ đồng."
    },
    {
      id: "hours_long_totality",
      myth: "Nhật thực toàn phần tại một nơi kéo dài liên tục hàng tiếng đồng hồ.",
      fact: "Thời gian nhật thực toàn phần (pha cực đại) tại một điểm chỉ kéo dài từ vài giây đến tối đa khoảng 7,5 phút.",
      detail: "Vùng bóng tối (umbra) của Mặt Trăng in lên Trái Đất chỉ rộng khoảng 100 - 270 km và lướt qua bề mặt với vận tốc siêu thanh (hơn 1.700 km/h). Toàn bộ quá trình từ lúc bắt đầu chạm rìa đến khi kết thúc kéo dài 2-3 giờ, nhưng pha che khuất hoàn toàn chỉ tính bằng phút.",
      recommendation: "Phân biệt giữa thời gian của toàn bộ chu kỳ và thời gian của pha toàn phần (totality)."
    }
  ],
  en: [
    {
      id: "monthly_eclipse",
      myth: "Eclipses happen every month (Solar at New Moon, Lunar at Full Moon).",
      fact: "There are only 4 to 7 eclipses each year worldwide.",
      detail: "The Moon's orbit is tilted about 5.14° relative to Earth's orbit around the Sun. Most months, the shadows miss above or below in space. Eclipses only happen when the Moon passes through the orbital nodes.",
      recommendation: "Toggle 'Orbit Inclination (5°)' in the simulation to see the shadow miss."
    },
    {
      id: "sunglasses_safety",
      myth: "You can use regular sunglasses or stacked sunglasses to watch a solar eclipse.",
      fact: "Extremely dangerous! Sunglasses do NOT block harmful UV and Infrared radiation.",
      detail: "Sunglasses cause your pupils to dilate, letting even more dangerous radiation penetrate the retina, causing permanent eye damage or eclipse blindness without pain.",
      recommendation: "Only use certified ISO 12312-2 solar viewers or indirect pinhole projection."
    },
    {
      id: "pitch_black_moon",
      myth: "During a total lunar eclipse, the Moon goes completely pitch black and disappears.",
      fact: "The Moon never turns pitch black; it glows reddish-orange (Blood Moon).",
      detail: "Earth's atmosphere acts as a lens, bending red wavelengths of sunlight around the edges of the planet into the umbra shadow cone (Rayleigh scattering).",
      recommendation: "Switch to 'Earth Sky Observer' in Lunar Eclipse mode to see the Blood Moon."
    },
    {
      id: "hours_long_totality",
      myth: "Total solar eclipse darkness lasts for several continuous hours at one spot.",
      fact: "Totality at any specific location lasts only from a few seconds to at most 7.5 minutes.",
      detail: "The Moon's umbra shadow footprint is only 100-270 km wide and sweeps across the surface faster than 1,700 km/h.",
      recommendation: "Distinguish between the entire partial eclipse timeline and the brief totality phase."
    }
  ]
};

export const quizQuestionsData: Record<'vi' | 'en', QuizQuestion[]> = {
  vi: [
    {
      id: "q1",
      question: "Trong hiện tượng Nhật thực, thứ tự sắp xếp thẳng hàng của ba thiên thể là gì?",
      options: [
        "Mặt Trời — Mặt Trăng — Trái Đất",
        "Mặt Trời — Trái Đất — Mặt Trăng",
        "Trái Đất — Mặt Trời — Mặt Trăng",
        "Mặt Trăng — Mặt Trời — Trái Đất"
      ],
      correctIndex: 0,
      explanation: "Nhật thực xảy ra khi Mặt Trăng nằm giữa Mặt Trời và Trái Đất, che khuất ánh sáng từ Mặt Trời chiếu tới bề mặt Trái Đất.",
      sgkReference: "KHTN 7 - Bài: Sự truyền ánh sáng & Hiện tượng bóng tối."
    },
    {
      id: "q2",
      question: "Vì sao không phải cứ đến ngày rằm (Trăng tròn) là lại có nguyệt thực?",
      options: [
        "Vì Mặt Trăng không quay quanh Trái Đất vào ngày rằm",
        "Vì mặt phẳng quỹ đạo Mặt Trăng nghiêng khoảng 5° so với mặt phẳng quỹ đạo Trái Đất",
        "Vì Trái Đất không có bầu khí quyển vào ngày rằm",
        "Vì Mặt Trời phát ra ít ánh sáng hơn vào ngày rằm"
      ],
      correctIndex: 1,
      explanation: "Do góc nghiêng 5.14°, đa số ngày rằm Mặt Trăng đi lệch lên phía trên hoặc xuống phía dưới vùng bóng tối của Trái Đất, chỉ khi gần điểm nút mới thẳng hàng.",
      sgkReference: "KHTN 7 - Chuyển động của các thiên thể trong Hệ Mặt Trời."
    },
    {
      id: "q3",
      question: "Người quan sát đứng trong vùng bóng nửa tối (penumbra) của Mặt Trăng trên Trái Đất sẽ nhìn thấy hiện tượng gì?",
      options: [
        "Nhật thực toàn phần",
        "Nhật thực một phần",
        "Nguyệt thực toàn phần",
        "Mặt Trời sáng chói bình thường"
      ],
      correctIndex: 1,
      explanation: "Vùng bóng nửa tối chỉ nhận được một phần ánh sáng từ nguồn sáng rộng. Do đó, người ở vùng này chỉ thấy một phần đĩa Mặt Trời bị che khuất (Nhật thực một phần).",
      sgkReference: "KHTN 7 - Bóng tối và bóng nửa tối."
    },
    {
      id: "q4",
      question: "Tại sao trong nguyệt thực toàn phần, Mặt Trăng lại có màu đỏ đồng (Trăng Máu) thay vì đen kịt?",
      options: [
        "Do bề mặt Mặt Trăng bị bốc cháy dưới nhiệt độ cao",
        "Do ánh sáng từ sao Hỏa chiếu sang",
        "Do khí quyển Trái Đất tán xạ ánh sáng xanh và khúc xạ ánh sáng đỏ chiếu tới Mặt Trăng",
        "Do Mặt Trời biến đổi thành sao khổng lồ đỏ"
      ],
      correctIndex: 2,
      explanation: "Hiện tượng tán xạ Rayleigh trong khí quyển Trái Đất lọc bỏ các bước sóng ngắn (xanh lam) và cho các bước sóng dài (đỏ/cam) đi qua rồi bẻ cong chiếu vào vùng bóng tối tới Mặt Trăng.",
      sgkReference: "KHTN 7 - Sự tán xạ và khúc xạ ánh sáng trong tự nhiên."
    },
    {
      id: "q5",
      question: "Cách nào sau đây là AN TOÀN khi quan sát nhật thực?",
      options: [
        "Đeo kính râm thời trang thông thường",
        "Nhìn qua tấm phim chụp X-quang",
        "Sử dụng kính quan sát nhật thực chuyên dụng đạt chuẩn ISO 12312-2",
        "Nhìn qua đáy chai thủy tinh màu xanh"
      ],
      correctIndex: 2,
      explanation: "Chỉ có kính đạt chuẩn quốc tế ISO 12312-2 mới lọc được hơn 99.999% ánh sáng chói lọi và chặn hoàn toàn bức xạ UV/IR nguy hiểm đến võng mạc.",
      sgkReference: "KHTN 7 - An toàn thực hành và bảo vệ mắt khi quan sát ánh sáng mạnh."
    }
  ],
  en: [
    {
      id: "q1",
      question: "In a Solar Eclipse, what is the correct spatial order of the three celestial bodies?",
      options: [
        "Sun — Moon — Earth",
        "Sun — Earth — Moon",
        "Earth — Sun — Moon",
        "Moon — Sun — Earth"
      ],
      correctIndex: 0,
      explanation: "A solar eclipse occurs when the Moon passes directly between the Sun and Earth, blocking sunlight from reaching parts of Earth.",
      sgkReference: "Grade 7 Science - Light Propagation & Shadows."
    },
    {
      id: "q2",
      question: "Why doesn't a lunar eclipse happen on every Full Moon?",
      options: [
        "Because the Moon stops orbiting on full moons",
        "Because the Moon's orbit is tilted about 5° relative to Earth's orbital plane",
        "Because Earth loses its atmosphere on full moon nights",
        "Because the Sun emits less light during full moon"
      ],
      correctIndex: 1,
      explanation: "Because of the 5.14° inclination, the Moon usually passes above or below Earth's shadow cone; it only eclipses when near an orbital node.",
      sgkReference: "Grade 7 Science - Celestial Motions in the Solar System."
    },
    {
      id: "q3",
      question: "An observer standing in the Moon's penumbra on Earth sees which phenomenon?",
      options: [
        "Total Solar Eclipse",
        "Partial Solar Eclipse",
        "Total Lunar Eclipse",
        "Completely bright normal Sun"
      ],
      correctIndex: 1,
      explanation: "The penumbra receives light from only part of the extended source. Hence, observers see only a fraction of the Sun blocked (partial eclipse).",
      sgkReference: "Grade 7 Science - Umbra and Penumbra."
    },
    {
      id: "q4",
      question: "Why does the Moon look reddish (Blood Moon) during a total lunar eclipse?",
      options: [
        "The Moon catches on fire due to space friction",
        "Light reflecting from Mars illuminates the Moon",
        "Earth's atmosphere scatters blue light and refracts red light into Earth's shadow",
        "The Sun temporarily transforms into a red giant"
      ],
      correctIndex: 2,
      explanation: "Rayleigh scattering in Earth's atmosphere filters out blue wavelengths and bends red wavelengths directly onto the Moon's darkened surface.",
      sgkReference: "Grade 7 Science - Light scattering and refraction in nature."
    },
    {
      id: "q5",
      question: "Which of the following methods is SAFE for viewing a solar eclipse?",
      options: [
        "Wearing dark fashion sunglasses",
        "Looking through medical X-ray film",
        "Using certified ISO 12312-2 solar eclipse glasses",
        "Looking through the base of a tinted glass bottle"
      ],
      correctIndex: 2,
      explanation: "Only certified ISO 12312-2 filters block >99.999% of intense visible light and 100% of harmful UV and IR radiation.",
      sgkReference: "Grade 7 Science - Eye safety when observing intense light."
    }
  ]
};
