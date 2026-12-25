type VisibleTrip = {
  id: string;
  participants: { id: string }[];
};

/**
 * 목록에 보이는 출장과 선택 상태를 맞춥니다.
 * 현재 선택이 목록에 있으면 null, 없으면 첫 출장 또는 빈 선택을 반환합니다.
 */
export function nextSelectionForVisibleTrips(
  visible: VisibleTrip[],
  selectedTripId: string,
  selectedParticipantId: string,
): { tripId: string; participantId: string } | null {
  const current = visible.find((trip) => trip.id === selectedTripId);
  if (current) {
    if (current.participants.some((participant) => participant.id === selectedParticipantId)) {
      return null;
    }
    return {
      tripId: current.id,
      participantId: current.participants[0]?.id ?? "",
    };
  }

  const next = visible[0];
  const tripId = next?.id ?? "";
  const participantId = next?.participants[0]?.id ?? "";
  if (tripId === selectedTripId && participantId === selectedParticipantId) {
    return null;
  }
  return { tripId, participantId };
}
