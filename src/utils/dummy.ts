import type { Participant } from "../types";

const NAME_POOL_M = [
  "김철수","박영호","이상민","최민수","정현우","강동현","조성민","윤재호","임태경",
  "한승우","서민석","오재훈","장준혁","유성호","권태민","홍길동","문대성","배준호","신영수","조병찬",
];
const NAME_POOL_F = [
  "김영희","박지민","이수진","최예린","정수아","강미경","조하늘","윤서연","임지현",
  "한가영","서유진","오나래","장미정","유다인","권혜진","황지원","문보경","배은지","신주아","조미선",
];
const ADDR_POOL = [
  "서울 강남구 역삼동","서울 마포구 합정동","서울 송파구 잠실동","서울 영등포구 여의도동",
  "경기 성남시 분당구","경기 수원시 영통구","경기 용인시 처인구","경기 고양시 일산동구",
  "경기 부천시 원미구","경기 안산시 단원구","경기 김포시 장기동",
  "인천 부평구 부평동","인천 연수구 송도동",
  "강원 춘천시 효자동","강원 강릉시 교동",
  "충남 천안시 동남구","충남 아산시 배방읍",
  "대전 유성구 봉명동","세종 한솔동",
  "전북 전주시 완산구","전남 여수시 학동","전남 순천시 조례동",
  "경북 포항시 북구","경북 구미시 송정동","대구 수성구 범어동",
  "경남 창원시 의창구","경남 김해시 외동","부산 해운대구 우동","부산 동래구 사직동",
  "제주 제주시 노형동","울산 남구 삼산동",
];

/** 다양한 패턴(희망조건·오류 포함)의 더미 참가자 N명 생성 */
export function generateDummyParticipants(n: number, dates: string[]): Participant[] {
  const arr: Participant[] = [];
  for (let i = 0; i < n; i++) {
    const isMale = Math.random() < 0.55;
    const baseName = isMale
      ? NAME_POOL_M[i % NAME_POOL_M.length]
      : NAME_POOL_F[i % NAME_POOL_F.length];
    const name = i >= NAME_POOL_M.length ? baseName + (i + 1) : baseName;

    const phone =
      "010-" +
      (1000 + i).toString().padStart(4, "0") +
      "-" +
      (5000 + i).toString().padStart(4, "0");

    const r = Math.random();
    let prefDate = "";
    let prefGroup = "";
    if (r < 0.25) {
      prefDate = dates[Math.floor(Math.random() * dates.length)];
      prefGroup = 1 + Math.floor(Math.random() * 4) + "그룹";
    } else if (r < 0.45) {
      prefDate = dates[Math.floor(Math.random() * dates.length)];
    } else if (r < 0.6) {
      prefGroup = 1 + Math.floor(Math.random() * 4) + "그룹";
    }

    let address = ADDR_POOL[Math.floor(Math.random() * ADDR_POOL.length)];
    let gender: "남" | "여" | "" = isMale ? "남" : "여";

    if (i === 3) address = ""; // 주소 누락
    if (i === 7) gender = ""; // 성별 누락
    if (i === 11 && arr[2]) {
      arr.push({
        id: "p" + i,
        name,
        phone: arr[2].phone, // 전화번호 중복
        gender,
        address,
        preferredDate: prefDate,
        preferredGroup: prefGroup,
        note: "",
      });
      continue;
    }

    arr.push({
      id: "p" + i,
      name,
      phone,
      gender,
      address,
      preferredDate: prefDate,
      preferredGroup: prefGroup,
      note: "",
    });
  }
  return arr;
}
