"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AttachmentPreviewDialog } from "@/components/AttachmentPreviewDialog";
import { DirectoryManageView } from "@/components/DirectoryManageView";
import { NoticeDialog } from "@/components/NoticeDialog";
import { ParticipantListPanel } from "@/components/ParticipantListPanel";
import { ParticipantPickerDialog } from "@/components/ParticipantPickerDialog";
import { ReportFormPanel } from "@/components/ReportFormPanel";
import type { TripFormValues } from "@/components/TripFormDialog";
import { TripListPanel } from "@/components/TripListPanel";
import { api } from "@/lib/api/client";
import { latestChangelogDate } from "@/lib/changelog";
import { hasUnseenChangelog } from "@/lib/changelog-seen";
import { isReportReadyToSubmit } from "@/lib/report-validation";
import {
  defaultTripFilterMonth,
  defaultTripFilterYear,
  tripMatchesPeriod,
} from "@/lib/trip-period-filter";
import type { Person, ReportForm, Team, Trip, WriteStatus } from "@/lib/types";
import { nextSelectionForVisibleTrips } from "@/lib/visible-trip-selection";
import { useTripDirectoryActions } from "@/lib/use-trip-directory-actions";
import { uiCanvas, uiPanel, uiPanelHeader } from "@/lib/ui-tokens";

export function TripReportDashboard() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [selectedParticipantId, setSelectedParticipantId] = useState("");
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
  const [directoryMounted, setDirectoryMounted] = useState(false);
  const [directoryShown, setDirectoryShown] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [unseenChangelog, setUnseenChangelog] = useState(false);
  const [arrival, setArrival] = useState<{
    token: number;
    message: string;
  } | null>(null);
  const directoryFrame = useRef<number | null>(null);
  const selectionRef = useRef({ tripId: "", participantId: "" });
  const directoryTimer = useRef<number | null>(null);
  const arrivalTimer = useRef<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const [nextPeople, nextTeams, nextTrips] = await Promise.all([
          api.getPeople(),
          api.getTeams(),
          api.getTrips(),
        ]);
        if (cancelled) return;

        setPeople(nextPeople);
        setTeams(nextTeams);
        setTrips(nextTrips);

        const year = defaultTripFilterYear();
        const month = defaultTripFilterMonth();
        const firstVisible = nextTrips.find((trip) =>
          tripMatchesPeriod(trip.startDate, trip.endDate, year, month),
        );
        setSelectedTripId(firstVisible?.id ?? "");
        setSelectedParticipantId(firstVisible?.participants[0]?.id ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "데이터를 불러오지 못했습니다. Supabase 스키마/시드 실행 여부를 확인해 주세요.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getChangelog()
      .then((items) => {
        if (!cancelled) {
          setUnseenChangelog(hasUnseenChangelog(latestChangelogDate(items)));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const closeNotice = useCallback(() => setNoticeOpen(false), []);
  const handleChangelogSeen = useCallback(() => {
    setUnseenChangelog(false);
  }, []);

  useEffect(() => {
    return () => {
      if (directoryFrame.current) cancelAnimationFrame(directoryFrame.current);
      if (directoryTimer.current) window.clearTimeout(directoryTimer.current);
      if (arrivalTimer.current) window.clearTimeout(arrivalTimer.current);
    };
  }, []);

  const openDirectory = () => {
    if (directoryTimer.current) {
      window.clearTimeout(directoryTimer.current);
      directoryTimer.current = null;
    }
    setDirectoryMounted(true);
    directoryFrame.current = requestAnimationFrame(() => {
      directoryFrame.current = requestAnimationFrame(() => {
        setDirectoryShown(true);
      });
    });
  };

  const closeDirectory = () => {
    if (directoryFrame.current) {
      cancelAnimationFrame(directoryFrame.current);
      directoryFrame.current = null;
    }
    setDirectoryShown(false);
    if (directoryTimer.current) window.clearTimeout(directoryTimer.current);
    directoryTimer.current = window.setTimeout(() => {
      setDirectoryMounted(false);
      directoryTimer.current = null;
    }, 200);
  };

  const showArrival = (message: string) => {
    if (arrivalTimer.current) window.clearTimeout(arrivalTimer.current);
    setArrival({ token: Date.now(), message });
    arrivalTimer.current = window.setTimeout(() => {
      setArrival(null);
      arrivalTimer.current = null;
    }, 1800);
  };

  const selectedTrip = useMemo(
    () => trips.find((trip) => trip.id === selectedTripId) ?? null,
    [trips, selectedTripId],
  );
  selectionRef.current = {
    tripId: selectedTripId,
    participantId: selectedParticipantId,
  };

  const handleVisibleTripsChange = useCallback((visible: Trip[]) => {
    const { tripId, participantId } = selectionRef.current;
    const next = nextSelectionForVisibleTrips(visible, tripId, participantId);
    if (!next) return;
    if (next.tripId !== tripId) setSelectedTripId(next.tripId);
    if (next.participantId !== participantId) {
      setSelectedParticipantId(next.participantId);
    }
  }, []);

  const selectedParticipant = useMemo(
    () =>
      selectedTrip?.participants.find(
        (participant) => participant.id === selectedParticipantId,
      ) ?? null,
    [selectedTrip, selectedParticipantId],
  );

  const existingPersonIds = useMemo(
    () =>
      (selectedTrip?.participants ?? [])
        .map((participant) => participant.personId)
        .filter((id): id is string => Boolean(id)),
    [selectedTrip],
  );

  const directoryActions = useTripDirectoryActions({
    people,
    teams,
    setPeople,
    setTeams,
    setTrips,
    setError,
  });

  const handleSelectTrip = (tripId: string) => {
    const trip = trips.find((item) => item.id === tripId);
    if (!trip) return;

    setSelectedTripId(tripId);
    setSelectedParticipantId(trip.participants[0]?.id ?? "");
  };

  const handleOpenTripFromDirectory = (
    tripId: string,
    participantId: string,
  ) => {
    const trip = trips.find((item) => item.id === tripId);
    if (!trip) return;
    const participant = trip.participants.find(
      (item) => item.id === participantId,
    );
    const nextParticipant =
      participant ?? trip.participants[0] ?? null;
    setSelectedTripId(tripId);
    setSelectedParticipantId(nextParticipant?.id ?? "");
    closeDirectory();
    showArrival(
      nextParticipant
        ? `${trip.name} · ${nextParticipant.name} 화면으로 이동했습니다`
        : `${trip.name} 화면으로 이동했습니다`,
    );
  };

  const handleSelectParticipant = (participantId: string) => {
    setSelectedParticipantId(participantId);
  };

  const handleAddTrip = async (values: TripFormValues) => {
    setSaving(true);
    setError("");
    try {
      const created = await api.createTrip({
        name: values.name,
        startDate: values.startDate,
        endDate: values.endDate,
        summary: values.summary,
      });
      setTrips((prev) => [...prev, created]);
      setSelectedTripId(created.id);
      setSelectedParticipantId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "출장 추가 실패");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTrip = async (tripId: string, values: TripFormValues) => {
    setSaving(true);
    setError("");
    try {
      await api.updateTrip(tripId, {
        name: values.name,
        summary: values.summary,
        startDate: values.startDate,
        endDate: values.endDate,
      });
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                name: values.name,
                summary: values.summary,
                startDate: values.startDate,
                endDate: values.endDate,
              }
            : trip,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "출장 수정 실패");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    setSaving(true);
    setError("");
    try {
      await api.deleteTrip(tripId);
      const remaining = trips.filter((trip) => trip.id !== tripId);
      setTrips(remaining);

      if (selectedTripId === tripId) {
        const nextTrip = remaining[0] ?? null;
        setSelectedTripId(nextTrip?.id ?? "");
        setSelectedParticipantId(nextTrip?.participants[0]?.id ?? "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "출장 삭제 실패");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenParticipantPicker = () => {
    if (!selectedTrip) return;
    setIsPickerOpen(true);
  };

  const handleConfirmParticipants = async (selectedPeople: Person[]) => {
    if (!selectedTrip || selectedPeople.length === 0) return;

    setSaving(true);
    setError("");
    try {
      const created = await api.addParticipants(
        selectedTrip.id,
        selectedPeople,
      );
      setTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== selectedTrip.id) return trip;
          return {
            ...trip,
            participants: [...trip.participants, ...created],
          };
        }),
      );
      setSelectedParticipantId(created[0]?.id ?? "");
      setIsPickerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "참가자 추가 실패");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteParticipant = async (participantId: string) => {
    if (!selectedTrip) return;

    setSaving(true);
    setError("");
    try {
      await api.deleteParticipant(selectedTrip.id, participantId);
      const remaining = selectedTrip.participants.filter(
        (participant) => participant.id !== participantId,
      );

      setTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== selectedTrip.id) return trip;
          return { ...trip, participants: remaining };
        }),
      );

      if (selectedParticipantId === participantId) {
        setSelectedParticipantId(remaining[0]?.id ?? "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "참가자 삭제 실패");
    } finally {
      setSaving(false);
    }
  };

  const handleReorderParticipants = async (orderedIds: string[]) => {
    if (!selectedTrip) return;

    const current = selectedTrip.participants;
    if (
      orderedIds.length !== current.length ||
      orderedIds.every((id, index) => current[index]?.id === id)
    ) {
      return;
    }

    const byId = new Map(
      current.map((participant) => [participant.id, participant]),
    );
    const reordered = orderedIds
      .map((id) => byId.get(id))
      .filter((participant): participant is (typeof current)[number] =>
        Boolean(participant),
      );
    if (reordered.length !== current.length) return;

    const previous = current;
    setTrips((prev) =>
      prev.map((trip) => {
        if (trip.id !== selectedTrip.id) return trip;
        return { ...trip, participants: reordered };
      }),
    );

    setError("");
    try {
      await api.reorderParticipants(selectedTrip.id, orderedIds);
    } catch (err) {
      setTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== selectedTrip.id) return trip;
          return { ...trip, participants: previous };
        }),
      );
      setError(err instanceof Error ? err.message : "참여자 순서 변경 실패");
    }
  };

  const handleFormChange = (nextForm: ReportForm) => {
    if (!selectedTrip || !selectedParticipant) return;

    setTrips((prev) =>
      prev.map((trip) => {
        if (trip.id !== selectedTrip.id) return trip;
        return {
          ...trip,
          participants: trip.participants.map((participant) =>
            participant.id === selectedParticipant.id
              ? { ...participant, form: nextForm }
              : participant,
          ),
        };
      }),
    );
  };

  const persistReport = async (status: WriteStatus) => {
    if (!selectedTrip || !selectedParticipant) return;

    setSaving(true);
    setError("");
    try {
      await api.saveReport(selectedParticipant.id, selectedParticipant.form, status);
      setTrips((prev) =>
        prev.map((trip) => {
          if (trip.id !== selectedTrip.id) return trip;
          return {
            ...trip,
            participants: trip.participants.map((participant) =>
              participant.id === selectedParticipant.id
                ? { ...participant, status }
                : participant,
            ),
          };
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : status === "완료"
            ? "제출 실패"
            : "임시 저장 실패",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDraftSave = () => {
    void persistReport("작성중");
  };

  const handleSubmit = () => {
    if (!selectedParticipant) return;
    if (!isReportReadyToSubmit(selectedParticipant.form)) return;
    void persistReport("완료");
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface-subtle">
        <p className="text-[14px] font-semibold text-ink-subtle">
          데이터를 불러오는 중…
        </p>
      </div>
    );
  }

  return (
    <div className={`flex h-screen min-w-[1280px] flex-col ${uiCanvas}`}>
      <header
        className={`flex h-14 shrink-0 items-center justify-between ${uiPanelHeader} bg-surface px-6`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <img
            src="/logo-sspe.png"
            alt="학교체육진흥회"
            className="h-9 w-auto shrink-0"
          />
          <span
            aria-hidden="true"
            className="h-4 w-px shrink-0 bg-edge"
          />
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold tracking-tight text-ink">
              출장 관리 & 붙임 자료 생성
            </h1>
            {saving ? (
              <p className="text-[12px] text-ink-subtle">저장 중…</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setNoticeOpen(true)}
            aria-label={
              unseenChangelog ? "작업 내용&요청, 새 적용 내용" : "작업 내용&요청"
            }
            className="relative shrink-0 rounded-xl bg-surface-muted px-3.5 py-2 text-[13px] font-bold text-ink-subtle transition-colors hover:bg-edge hover:text-ink"
          >
            작업 내용&요청
            {unseenChangelog ? (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-accent ring-2 ring-surface"
              />
            ) : null}
          </button>
          <button
            type="button"
            onClick={openDirectory}
            className="shrink-0 rounded-xl bg-surface-muted px-3.5 py-2 text-[13px] font-bold text-ink-subtle transition-colors hover:bg-edge hover:text-ink"
          >
            팀/인원 관리
          </button>
        </div>
      </header>

      {error ? (
        <div className="border-b border-danger-edge bg-danger-soft px-6 py-2 text-[13px] font-medium text-danger">
          {error}
        </div>
      ) : null}

      {arrival ? (
        <p
          key={arrival.token}
          role="status"
          aria-live="polite"
          className="arrival-banner pointer-events-none fixed top-[79px] left-1/2 z-[60] flex h-9 w-max items-center justify-center rounded-full border border-edge-selected bg-selected px-4 text-[13px] font-bold leading-none text-accent shadow-[0_8px_24px_rgba(25,31,40,0.12)]"
        >
          {arrival.message}
        </p>
      ) : null}

      <main className="flex min-h-0 flex-1 gap-3 p-3">
        <TripListPanel
          trips={trips}
          selectedTripId={selectedTripId}
          onSelectTrip={handleSelectTrip}
          onVisibleTripsChange={handleVisibleTripsChange}
          onAddTrip={handleAddTrip}
          onUpdateTrip={handleUpdateTrip}
          onDeleteTrip={handleDeleteTrip}
          onOpenAttachment={() => setIsAttachmentOpen(true)}
          arrivalToken={arrival?.token}
        />
        {selectedTrip ? (
          <ParticipantListPanel
            participants={selectedTrip.participants}
            people={people}
            selectedParticipantId={selectedParticipantId}
            arrivalToken={arrival?.token}
            onSelectParticipant={handleSelectParticipant}
            onAddParticipant={handleOpenParticipantPicker}
            onDeleteParticipant={handleDeleteParticipant}
            onReorderParticipants={handleReorderParticipants}
          />
        ) : (
          <aside
            className={`flex h-full w-[10%] min-w-[140px] flex-col overflow-hidden ${uiPanel}`}
          >
            <header className={`flex h-[56px] shrink-0 items-center ${uiPanelHeader} px-3`}>
              <h2 className="truncate text-[15px] font-bold tracking-tight text-ink">
                참여자
              </h2>
            </header>
            <div className="h-[60px] shrink-0 px-3 py-3">
              <div className="flex h-full items-center justify-center rounded-xl border border-edge bg-surface px-3 shadow-sm">
                <p className="text-[13px] font-semibold text-ink-subtle">
                  인원 0명
                </p>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center px-3 text-center">
              <p className="text-[12px] leading-5 text-ink-subtle">
                출장을 선택해 주세요
              </p>
            </div>
          </aside>
        )}
        <ReportFormPanel
          participant={selectedParticipant}
          form={selectedParticipant?.form ?? null}
          directoryPeople={people}
          tripParticipants={selectedTrip?.participants ?? []}
          tripName={selectedTrip?.name ?? ""}
          tripStartDate={selectedTrip?.startDate ?? ""}
          tripEndDate={selectedTrip?.endDate ?? ""}
          saving={saving}
          onChange={handleFormChange}
          onDraftSave={handleDraftSave}
          onSubmit={handleSubmit}
        />
      </main>

      {directoryMounted ? (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 transition-opacity duration-200 ${
            directoryShown ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="directory-modal-title"
            className={`flex h-[min(760px,92vh)] w-full max-w-[1480px] flex-col overflow-hidden rounded-2xl bg-surface-subtle shadow-[0_16px_40px_rgba(0,0,0,0.16)] transition-all duration-200 ${
              directoryShown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
            }`}
          >
            <header
              className={`flex h-14 shrink-0 items-center justify-between gap-3 ${uiPanelHeader} bg-surface px-5`}
            >
              <div className="flex min-w-0 items-baseline gap-2.5">
                <h2
                  id="directory-modal-title"
                  className="shrink-0 text-[16px] font-bold text-ink"
                >
                  팀/인원 관리
                </h2>
                <p className="truncate text-[12px] text-ink-subtle">
                  팀과 팀원을 관리하고 출장비 누적 현황을 확인할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={closeDirectory}
                className="shrink-0 rounded-xl bg-surface-muted px-3 py-1.5 text-[13px] font-bold text-ink-subtle transition-colors hover:bg-edge"
              >
                닫기
              </button>
            </header>
            <DirectoryManageView
              embedded
              people={people}
              teams={teams}
              trips={trips}
              onRequestClose={closeDirectory}
              {...directoryActions}
              onOpenTrip={handleOpenTripFromDirectory}
            />
          </div>
        </div>
      ) : null}

      {isPickerOpen ? (
        <ParticipantPickerDialog
          people={people}
          teams={teams}
          existingPersonIds={existingPersonIds}
          onConfirm={handleConfirmParticipants}
          onCancel={() => setIsPickerOpen(false)}
        />
      ) : null}

      <NoticeDialog
        open={noticeOpen}
        people={people}
        onClose={closeNotice}
        onChangelogSeen={handleChangelogSeen}
      />

      <a
        href="/dev/requests"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="개발자 전용 페이지, 새 탭에서 열림"
        className="group fixed right-8 bottom-8 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-edge bg-surface text-ink-subtle shadow-[0_4px_16px_rgba(25,31,40,0.12)] transition-colors hover:bg-edge hover:text-ink"
      >
        <span className="pointer-events-none absolute right-0 bottom-full mb-2.5 rounded-lg bg-ink px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white opacity-0 shadow-[0_8px_20px_rgba(25,31,40,0.16)] transition-opacity group-hover:opacity-100">
          개발자 전용 페이지
          <span
            aria-hidden="true"
            className="absolute top-full right-3 border-[5px] border-transparent border-t-ink"
          />
        </span>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 8 4 12l4 4M16 8l4 4-4 4M13 6l-2 12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </a>

      {isAttachmentOpen && selectedTrip ? (
        <AttachmentPreviewDialog
          trip={selectedTrip}
          people={people}
          onClose={() => setIsAttachmentOpen(false)}
          onSelectParticipant={handleSelectParticipant}
        />
      ) : null}
    </div>
  );
}
