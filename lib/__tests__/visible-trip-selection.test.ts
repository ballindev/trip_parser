import { describe, expect, it } from "vitest";
import {
  defaultTripFilterMonth,
  defaultTripFilterYear,
  tripMatchesPeriod,
} from "@/lib/trip-period-filter";
import { nextSelectionForVisibleTrips } from "@/lib/visible-trip-selection";
import { makeParticipant, makeTrip } from "./fixtures";

describe("화면에 보이는 출장과 참여자 선택", () => {
  const november = makeTrip({
    id: "nov",
    name: "11월 출장",
    startDate: "2026-11-28",
    endDate: "2026-11-30",
    participants: [makeParticipant({ id: "nov-person" })],
  });
  const december = makeTrip({
    id: "dec",
    name: "12월 출장",
    startDate: "2026-12-04",
    endDate: "2026-12-04",
    participants: [makeParticipant({ id: "dec-person" })],
  });

  it("이번 달 필터에는 그 달 출장만 남고, 빈 목록이면 이전 선택을 비운다", () => {
    const now = new Date(2026, 11, 9);
    const year = defaultTripFilterYear(now);
    const month = defaultTripFilterMonth(now);
    const visible = [november, december].filter((trip) =>
      tripMatchesPeriod(trip.startDate, trip.endDate, year, month),
    );

    expect(month).toBe(12);
    expect(visible.map((trip) => trip.id)).toEqual(["dec"]);
    expect(nextSelectionForVisibleTrips([], november.id, "nov-person")).toEqual({
      tripId: "",
      participantId: "",
    });
  });

  it("출장이 없는 달로 좁히면 이전 달 선택을 비운다", () => {
    const visible = [november, december].filter((trip) =>
      tripMatchesPeriod(trip.startDate, trip.endDate, 2026, 1),
    );

    expect(visible).toEqual([]);
    expect(nextSelectionForVisibleTrips(visible, november.id, "nov-person")).toEqual({
      tripId: "",
      participantId: "",
    });
  });
  it("보이는 출장이 있으면 그 출장으로 선택을 옮긴다", () => {
    const visible = [december];
    expect(nextSelectionForVisibleTrips(visible, november.id, "nov-person")).toEqual({
      tripId: "dec",
      participantId: "dec-person",
    });
  });

  it("이미 보이는 출장이 선택되어 있으면 바꾸지 않는다", () => {
    expect(nextSelectionForVisibleTrips([december], "dec", "dec-person")).toBeNull();
  });
});