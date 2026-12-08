/* 한끗 — Supabase 공개 설정(회원·댓글·좋아요·신고·조회수).
   anonKey 는 브라우저에 공개돼도 되는 publishable 키다(권한은 DB 의 RLS 가 막는다 — backend/supabase/community.sql).
   service_role·secret 키는 절대 여기에 넣지 않는다.
   community: false 면 회원 기능 화면이 전부 꺼진다(메일 발송·인증 설정을 마치기 전까지 끈 채로 둔다).
   끈 상태에서 미리 보려면 브라우저 콘솔에서 localStorage.setItem('hk-community','1'). */
window.HANGEUT_SUPABASE = {
  url: '',
  anonKey: '',
  community: false
};
