/**
 * distanceService
 * - MVP: 한국 주요 시군구 샘플 좌표 + Haversine 거리 계산.
 * - 추후 카카오/네이버 지도 API로 `geocode()`만 교체하면 그대로 동작.
 */

export const REGION_COORDS: Record<string, [number, number]> = {
  서울: [37.5665, 126.978],
  강남구: [37.5172, 127.0473],
  서초구: [37.4837, 127.0324],
  송파구: [37.5145, 127.1059],
  강서구: [37.5509, 126.8495],
  마포구: [37.5663, 126.9019],
  노원구: [37.6543, 127.0568],
  성북구: [37.5894, 127.0167],
  관악구: [37.4784, 126.9516],
  영등포구: [37.5264, 126.8962],
  광진구: [37.5384, 127.0822],
  종로구: [37.5729, 126.9794],

  경기: [37.4138, 127.5183],
  수원: [37.2636, 127.0286],
  성남: [37.4201, 127.1265],
  분당구: [37.3522, 127.1086],
  용인: [37.241, 127.1776],
  고양: [37.6584, 126.832],
  부천: [37.5035, 126.766],
  안양: [37.3943, 126.9568],
  안산: [37.3219, 126.8309],
  남양주: [37.636, 127.2165],
  화성: [37.1996, 126.8311],
  평택: [36.9921, 127.1129],
  의정부: [37.7381, 127.0337],
  광명: [37.4795, 126.8649],
  하남: [37.5392, 127.2148],
  구리: [37.5944, 127.1296],
  김포: [37.6152, 126.7156],
  파주: [37.7599, 126.78],
  이천: [37.272, 127.4348],

  인천: [37.4563, 126.7052],
  부평구: [37.5074, 126.7218],
  연수구: [37.4101, 126.6783],

  강원: [37.8228, 128.1555],
  춘천: [37.8813, 127.7298],
  원주: [37.3422, 127.9202],
  강릉: [37.7519, 128.8761],
  속초: [38.207, 128.5918],

  충북: [36.6357, 127.4914],
  청주: [36.6424, 127.489],
  충주: [36.991, 127.9259],

  충남: [36.5184, 126.8],
  천안: [36.8151, 127.1139],
  아산: [36.7898, 127.0019],
  공주: [36.4467, 127.119],

  대전: [36.3504, 127.3845],
  세종: [36.4801, 127.289],

  전북: [35.7175, 127.153],
  전주: [35.8242, 127.148],
  익산: [35.9483, 126.9576],

  전남: [34.8161, 126.463],
  광주: [35.1595, 126.8526],
  여수: [34.7604, 127.6622],
  순천: [34.9506, 127.4872],
  목포: [34.8118, 126.3922],

  경북: [36.4919, 128.8889],
  포항: [36.019, 129.3435],
  안동: [36.5684, 128.7294],
  구미: [36.1196, 128.3445],
  경주: [35.8562, 129.2247],

  대구: [35.8714, 128.6014],

  경남: [35.4606, 128.2132],
  창원: [35.228, 128.6811],
  김해: [35.2342, 128.8896],
  진주: [35.18, 128.1076],
  양산: [35.3349, 129.0376],

  부산: [35.1796, 129.0756],
  해운대구: [35.1631, 129.1639],
  울산: [35.5384, 129.3114],
  제주: [33.4996, 126.5312],
};

const SAMPLE_REGIONS = Object.keys(REGION_COORDS);

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface GeocodeResult {
  region: string;
  coords: [number, number];
}

/** 주소 문자열에서 가장 길게 일치하는 지역명을 찾아 좌표 반환. 추후 API로 교체 가능. */
export function geocode(address: string): GeocodeResult | null {
  if (!address) return null;
  const a = String(address);
  const matches = SAMPLE_REGIONS.filter((r) => a.indexOf(r) >= 0).sort(
    (x, y) => y.length - x.length
  );
  if (matches.length === 0) return null;
  const region = matches[0];
  return { region, coords: REGION_COORDS[region] };
}

export const distanceService = {
  /** 두 주소의 직선 거리 (km). 매칭 실패 시 null. */
  distanceKm(fromAddress: string, toAddress: string): number | null {
    const a = geocode(fromAddress);
    const b = geocode(toAddress);
    if (!a || !b) return null;
    return haversineKm(a.coords[0], a.coords[1], b.coords[0], b.coords[1]);
  },
  regionOf(address: string): string {
    return geocode(address)?.region ?? "";
  },
};
