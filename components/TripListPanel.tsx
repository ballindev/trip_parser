"use client";

import { useEffect, useMemo, useState } from "react";
import {
  TripFormDialog,
  type TripFormValues,
} from "@/components/TripFormDialog";
import {
  RowDeleteButton,
  RowEditButton,
} from "@/components/RowActionIcons";
import { TripDayCount, tripDayCountLabel } from "@/components/TripDayCount";
import {
  countTripDays,
  formatDateRange,
  formatDateRangeWithWeekday,
  participationBadge,
} from "@/lib/format";
import { listCardClassName } from "@/lib/list-card-styles";
import {
  defaultTripFilterMonth,
  defaultTripFilterYear,
  tripFilterYears,
  tripMatchesPeriod,
  type TripPeriodValue,
} from "@/lib/trip-period-filter";
import type { Trip } from "@/lib/types";
import { useDialogKeyboard } from "@/lib/use-dialog-keyboard";
import { uiPanel, uiPanelHeader } from "@/lib/ui-tokens";

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="M16 16.5L20 20.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function todayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type TripListPanelProps = {
  trips: Trip[];
  selectedTripId: string;
  onSelectTrip: (tripId: string) => void;
  onVisibleTripsChange: (trips: Trip[]) => void;
  onAddTrip: (values: TripFormValues) => void;
  onUpdateTrip: (tripId: string, values: TripFormValues) => void;
  onDeleteTrip: (tripId: string) => void;
  onOpenAttachment: () => void;
  arrivalToken?: number;
};

type FormDialogState =
  | { mode: "create" }
  | { mode: "edit"; tripId: string; values: TripFormValues }
  | null;

export function TripListPanel({
  trips,
  selectedTripId,
  onSelectTrip,
  onVisibleTripsChange,
  onAddTrip,
  onUpdateTrip,
  onDeleteTrip,
  onOpenAttachment,
  arrivalToken,
}: TripListPanelProps) {
  const [deleteTarget, setDeleteTarget] = useState<Trip | null>(null);
  const [formDialog, setFormDialog] = useState<FormDialogState>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState<TripPeriodValue>(() =>
    defaultTripFilterYear(),
  );
  const [monthFilter, setMonthFilter] = useState<TripPeriodValue>(() =>
    defaultTripFilterMonth(),
  );
  const years = tripFilterYears();

  const selectedTrip =
    trips.find((trip) => trip.id === selectedTripId) ?? null;

  const periodTrips = useMemo(
    () =>
      trips.filter((trip) =>
        tripMatchesPeriod(
          trip.startDate,
          trip.endDate,
          yearFilter,
          monthFilter,
        ),
      ),
    [trips, yearFilter, monthFilter],
  );

  const filteredTrips = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return periodTrips;

    return periodTrips.filter((trip) => {
      const dateLabel = formatDateRange(trip.startDate, trip.endDate).toLowerCase();
      return (
        trip.name.toLowerCase().includes(query) ||
        trip.summary.toLowerCase().includes(query) ||
        dateLabel.includes(query)
      );
    });
  }, [periodTrips, searchQuery]);

  const visibleTripKey = trips
    .map((trip) => `${trip.id}\0${trip.startDate}\0${trip.endDate}`)
    .join("\n");

  useEffect(() => {
    onVisibleTripsChange(filteredTrips);
  }, [
    filteredTrips,
    monthFilter,
    onVisibleTripsChange,
    searchQuery,
    visibleTripKey,
    yearFilter,
  ]);

  useEffect(() => {
    if (!arrivalToken || !selectedTripId) return;
    document.getElementById(`trip-card-${selectedTripId}`)?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [arrivalToken, selectedTripId]);

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    onDeleteTrip(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleCancelDelete = () => {
    setDeleteTarget(null);
  };

  useDialogKeyboard({
    enabled: Boolean(deleteTarget) && !formDialog,
    onConfirm: handleConfirmDelete,
    onCancel: handleCancelDelete,
  });

  const handleOpenCreate = () => {
    setFormDialog({ mode: "create" });
  };

  const handleOpenEdit = (trip: Trip) => {
    setFormDialog({
      mode: "edit",
      tripId: trip.id,
      values: {
        name: trip.name,
        summary: trip.summary,
        startDate: trip.startDate,
        endDate: trip.endDate,
      },
    });
  };

  const handleConfirmForm = (values: TripFormValues) => {
    if (!formDialog) return;

    if (formDialog.mode === "create") {
      onAddTrip(values);
    } else {
      onUpdateTrip(formDialog.tripId, values);
    }

    setFormDialog(null);
  };

  return (
    <aside
      className={`relative flex h-full w-[20%] min-w-[280px] flex-col overflow-hidden ${uiPanel}`}
    >
      <header
        className={`flex h-[56px] shrink-0 items-center justify-between gap-2 ${uiPanelHeader} px-4`}
      >
        <h2 className="min-w-0 truncate text-[15px] font-bold tracking-tight text-ink">
          출장 목록{" "}
          <span className="font-medium text-ink-subtle">
            ({filteredTrips.length})
          </span>
        </h2>
        <button
          type="button"
          onClick={handleOpenCreate}
          aria-label="출장 추가"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-lg font-bold leading-none text-white transition-colors hover:bg-accent-hover"
        >
          +
        </button>
      </header>

      <div className="h-[60px] shrink-0 px-4 py-3">
        <div className="flex h-full gap-2">
          <select
            aria-label="연도"
            value={yearFilter === "all" ? "all" : String(yearFilter)}
            onChange={(event) => {
              const next = event.target.value;
              setYearFilter(next === "all" ? "all" : Number(next));
            }}
            className="h-full w-auto shrink-0 rounded-xl border border-edge bg-surface px-2 text-[13px] font-semibold text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
          >
            <option value="all">전체</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}년
              </option>
            ))}
          </select>
          <select
            aria-label="월"
            value={monthFilter === "all" ? "all" : String(monthFilter)}
            onChange={(event) => {
              const next = event.target.value;
              setMonthFilter(next === "all" ? "all" : Number(next));
            }}
            className="h-full w-auto shrink-0 rounded-xl border border-edge bg-surface px-2 text-[13px] font-semibold text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
          >
            <option value="all">전체</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
              <option key={month} value={month}>
                {month}월
              </option>
            ))}
          </select>
          <div className="relative h-full min-w-0 flex-1">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-subtle">
              <SearchIcon />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="검색"
              aria-label="출장 검색"
              className="h-full w-full rounded-xl border border-edge bg-surface pr-7 pl-8 text-[13px] text-ink outline-none transition placeholder:text-ink-subtle focus:border-accent focus:ring-2 focus:ring-accent/15 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="검색어 지우기"
                className="absolute top-1/2 right-1 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg text-[12px] font-bold text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
              >
                ×
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-4">
        {trips.length === 0 ? (
          <div className="rounded-2xl border border-edge bg-surface px-4 py-8 text-center shadow-sm">
            <p className="text-[13px] font-semibold text-ink-subtle">
              등록된 출장이 없습니다
            </p>
            <p className="mt-1 text-[12px] text-ink-subtle">
              + 버튼으로 출장을 추가해 주세요
            </p>
          </div>
        ) : periodTrips.length === 0 ? (
          <div className="rounded-2xl border border-edge bg-surface px-4 py-8 text-center shadow-sm">
            <p className="text-[13px] font-semibold text-ink-subtle">
              선택한 기간의 출장이 없습니다
            </p>
            <p className="mt-1 text-[12px] text-ink-subtle">
              연도나 월을 바꿔 보세요
            </p>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="rounded-2xl border border-edge bg-surface px-4 py-8 text-center shadow-sm">
            <p className="text-[13px] font-semibold text-ink-subtle">
              검색 결과가 없습니다
            </p>
            <p className="mt-1 text-[12px] text-ink-subtle">
              다른 키워드로 다시 검색해 주세요
            </p>
          </div>
        ) : (
          filteredTrips.map((trip) => {
            const completed = trip.participants.filter(
              (p) => p.status === "완료",
            ).length;
            const selected = trip.id === selectedTripId;
            const dateRange = formatDateRangeWithWeekday(
              trip.startDate,
              trip.endDate,
            );
            const tripDays = countTripDays(trip.startDate, trip.endDate);
            const dayLabel = tripDayCountLabel(tripDays);

            return (
              <div
                key={trip.id}
                id={`trip-card-${trip.id}`}
                className={listCardClassName({
                  selected,
                  withTransition: true,
                })}
              >
                {selected && arrivalToken ? (
                  <span
                    key={arrivalToken}
                    aria-hidden="true"
                    className="arrival-flash pointer-events-none absolute inset-0 z-0"
                  />
                ) : null}
                {selected ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-accent"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => onSelectTrip(trip.id)}
                  onDoubleClick={() => handleOpenEdit(trip)}
                  className="relative z-10 w-full px-4 py-3 text-left"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2">
                      <p
                        className="flex min-w-0 items-center gap-1 text-[12px] leading-4 font-semibold text-ink-secondary"
                        title={dayLabel ? `${dateRange} · ${dayLabel}` : dateRange}
                      >
                        <span className="truncate">{dateRange}</span>
                        <TripDayCount days={tripDays} />
                      </p>
                    <span
                      className={`inline-flex h-4 shrink-0 items-center rounded-full px-1.5 text-[10px] leading-none font-semibold whitespace-nowrap ${
                        selected
                          ? "bg-selected text-accent"
                          : "bg-surface text-ink-subtle"
                      }`}
                    >
                      {participationBadge(
                        completed,
                        trip.participants.length,
                      )}
                    </span>
                    <h3
                      className={`col-span-2 mt-2 truncate text-[16px] font-bold leading-5 text-ink ${
                        trip.summary ? "" : "pr-12"
                      }`}
                      title={trip.name}
                    >
                      {trip.name}
                    </h3>
                    {trip.summary ? (
                      <p
                        className="col-span-2 mt-1 truncate pr-12 text-[12px] leading-4 text-ink-subtle"
                        title={trip.summary}
                      >
                        {trip.summary}
                      </p>
                    ) : null}
                  </div>
                </button>
                <div className="pointer-events-none absolute right-3 bottom-3 z-10 flex items-center gap-1 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
                  <RowEditButton
                    label="출장 수정"
                    size="compact"
                    onClick={() => handleOpenEdit(trip)}
                  />
                  <RowDeleteButton
                    label="출장 삭제"
                    size="compact"
                    onClick={() => setDeleteTarget(trip)}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 border-t border-edge px-4 py-3">
        <button
          type="button"
          onClick={onOpenAttachment}
          disabled={!selectedTrip}
          className="flex w-full items-center justify-center rounded-xl bg-accent px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle"
        >
          붙임 자료 생성
        </button>
      </div>

      {formDialog ? (
        <TripFormDialog
          mode={formDialog.mode}
          initialValues={
            formDialog.mode === "create"
              ? {
                  name: "",
                  summary: "",
                  startDate: todayIsoDate(),
                  endDate: todayIsoDate(),
                }
              : formDialog.values
          }
          onConfirm={handleConfirmForm}
          onCancel={() => setFormDialog(null)}
        />
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-trip-title"
            className="w-full max-w-[360px] rounded-2xl bg-surface p-6 shadow-[0_16px_40px_rgba(0,0,0,0.16)]"
          >
            <h3
              id="delete-trip-title"
              className="text-[17px] font-bold text-ink"
            >
              출장을 삭제할까요?
            </h3>
            <p className="mt-2 text-[14px] leading-6 text-ink-subtle">
              <span className="font-semibold text-ink">
                {deleteTarget.name}
              </span>
              을(를) 목록에서 삭제합니다. 참여자 데이터도 함께 삭제되며 복구할
              수 없습니다.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-danger px-4 py-3 text-[14px] font-bold text-white transition-colors hover:bg-danger-hover"
              >
                삭제
              </button>
              <button
                type="button"
                onClick={handleCancelDelete}
                className="rounded-xl bg-surface-muted px-4 py-3 text-[14px] font-bold text-ink-subtle transition-colors hover:bg-edge"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
