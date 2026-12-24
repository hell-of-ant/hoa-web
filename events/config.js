/*
 * HELL OF ANT 설정 파일
 * Supabase 대시보드 > Project Settings 에서 두 값을 복사해 붙여넣으세요.
 *  - supabaseUrl     : Data API 메뉴의 Project URL
 *  - supabaseAnonKey : API Keys 메뉴의 Publishable key (sb_publishable_...)
 *                      또는 Legacy API Keys 탭의 anon public 키 (eyJ...)
 *  - apiBase         : 개미지옥 백엔드 주소. 일정·갈래요·회원 데이터는 모두 여기로 (DB 는 직접 부르지 않음)
 *  - kakaoJsKey      : 카카오 JavaScript 키(카카오톡 공유용, 브라우저 공개 키)
 * 이 값들은 공개돼도 괜찮은 값이에요. Supabase 키는 로그인에만 써요.
 * secret key / service_role 키는 절대 넣지 마세요.
 */
window.HOA_CONFIG = {
  supabaseUrl: "https://hukslyfwiwmwkbdhjonh.supabase.co",
  supabaseAnonKey: "sb_publishable_Zfi56cQH6i5ow0sVqkqiXQ_t5e45cdQ",
  apiBase: "https://api-gw.hell-of-ant.com/api/v1",
  kakaoJsKey: "6fc0a795cc530ac2725b91ff78ab44e9",
  instagram: "hoa__official",
  defaultPoster: "default-poster.png",
  // 소셜 로그인 버튼 순서. Supabase 에서 켠 것만 넣으세요(예: ["kakao","google","apple"])
  authProviders: ["kakao","apple"],
  // 이용 규칙(terms.html) 판 이름. 서버가 아는 판과 같아야 동의가 저장돼요. 규칙을 크게 고치면 서버와 함께 바꾸세요
  termsVersion: "2026-12-23"
};
