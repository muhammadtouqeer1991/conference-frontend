import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { config } from "@fortawesome/fontawesome-svg-core";
import {
  faArrowLeft,
  faArrowRight,
  faBell,
  faBuilding,
  faCalendarCheck,
  faCalendarDays,
  faChartLine,
  faCircleInfo,
  faHeartPulse,
  faLock,
  faLocationDot,
  faPlus,
  faQrcode,
  faShieldHalved,
  faUtensils,
  faUserDoctor,
} from "@fortawesome/free-solid-svg-icons";

config.autoAddCss = false;

const icons = {
  "arrow-left": faArrowLeft,
  "arrow-right": faArrowRight,
  bell: faBell,
  building: faBuilding,
  "calendar-check": faCalendarCheck,
  "calendar-days": faCalendarDays,
  "chart-line": faChartLine,
  "circle-info": faCircleInfo,
  "heart-pulse": faHeartPulse,
  lock: faLock,
  "location-dot": faLocationDot,
  plus: faPlus,
  qrcode: faQrcode,
  "shield-halved": faShieldHalved,
  utensils: faUtensils,
  "user-doctor": faUserDoctor,
};

export default function AppIcon({ name, ...props }) {
  const icon = icons[name];

  if (!icon) {
    throw new Error(`Unknown icon: ${name}`);
  }

  return <FontAwesomeIcon icon={icon} {...props} />;
}
