import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ExhibitionPreviewScene from "../components/panel/ExhibitionPreviewScene";
import { buildDevRoom } from "./devRooms";
import "../App.css";

/** DEV ONLY: /dev/rooms/:id — walks through a room of devRooms.ts (see there). */
export default function DevRoomPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const exhibition = useMemo(() => buildDevRoom(id), [id]);
  return (
    <ExhibitionPreviewScene exhibition={exhibition} showLoadingScreen={false} badgeKey="exhibitionPreviewBadge" onBack={() => navigate("/")} />
  );
}
