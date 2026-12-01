import {
  IconAdjustmentsHorizontal, IconArrowBackUp, IconArrowForwardUp, IconBold, IconBrandLinkedin, IconItalic, IconLink, IconList, IconListNumbers, IconQuote,
  IconBulb, IconCheck, IconChevronDown, IconChevronUp, IconCreditCard, IconDots, IconFileText, IconGripVertical, IconLayoutDashboard, IconLoader2,
  IconLogout, IconMoon, IconPlug, IconPlus, IconSelector, IconSettings, IconSun, IconTarget, IconTrash, IconUserCircle, IconUsers, IconWorld, IconX,
} from "@tabler/icons-react";
import { SiFacebook, SiGooglesearchconsole, SiInstagram, SiSanity, SiWordpress, SiX } from "@icons-pack/react-simple-icons";

type P = { size?: number };

export const Plus = ({ size = 18 }: P) => <IconPlus size={size} />;
export const Check = ({ size = 18 }: P) => <IconCheck size={size} />;
export const More = ({ size = 18 }: P) => <IconDots size={size} />;
export const Bold = ({ size = 16 }: P) => <IconBold size={size} />;
export const Italic = ({ size = 16 }: P) => <IconItalic size={size} />;
export const LinkIcon = ({ size = 16 }: P) => <IconLink size={size} />;
export const BulletList = ({ size = 16 }: P) => <IconList size={size} />;
export const NumberedList = ({ size = 16 }: P) => <IconListNumbers size={size} />;
export const Quote = ({ size = 16 }: P) => <IconQuote size={size} />;
export const Undo = ({ size = 16 }: P) => <IconArrowBackUp size={size} />;
export const Redo = ({ size = 16 }: P) => <IconArrowForwardUp size={size} />;
export const Close = ({ size = 16 }: P) => <IconX size={size} />;
export const Up = ({ size = 16 }: P) => <IconChevronUp size={size} />;
export const Down = ({ size = 16 }: P) => <IconChevronDown size={size} />;
export const Trash = ({ size = 16 }: P) => <IconTrash size={size} />;
export const Grip = ({ size = 16 }: P) => <IconGripVertical size={size} />;
export const Spinner = ({ size = 18 }: P) => <IconLoader2 size={size} className="spin" />;
export const Sun = ({ size = 18 }: P) => <IconSun size={size} />;
export const Moon = ({ size = 18 }: P) => <IconMoon size={size} />;
export const Gear = ({ size = 18 }: P) => <IconSettings size={size} />;
export const ChevronsUpDown = ({ size = 18 }: P) => <IconSelector size={size} />;
export const Dashboard = ({ size = 18 }: P) => <IconLayoutDashboard size={size} />;
export const Articles = ({ size = 18 }: P) => <IconFileText size={size} />;
export const Strategy = ({ size = 18 }: P) => <IconTarget size={size} />;
export const Opportunities = ({ size = 18 }: P) => <IconBulb size={size} />;
export const Connections = ({ size = 18 }: P) => <IconPlug size={size} />;
export const SiteSettings = ({ size = 18 }: P) => <IconAdjustmentsHorizontal size={size} />;
export const Team = ({ size = 18 }: P) => <IconUsers size={size} />;
export const Sites = ({ size = 18 }: P) => <IconWorld size={size} />;
export const Account = ({ size = 18 }: P) => <IconUserCircle size={size} />;
export const Subscription = ({ size = 18 }: P) => <IconCreditCard size={size} />;
export const SignOut = ({ size = 18 }: P) => <IconLogout size={size} />;

/** Logos de marque : Simple Icons. Seul LinkedIn vient de Tabler (retiré de Simple Icons à la demande de la marque). */
export const LinkedIn = ({ size = 18 }: P) => <IconBrandLinkedin size={size} />;
export const Instagram = ({ size = 18 }: P) => <SiInstagram size={size} />;
export const Facebook = ({ size = 18 }: P) => <SiFacebook size={size} />;
export const XLogo = ({ size = 18 }: P) => <SiX size={size} />;
export const WordPress = ({ size = 18 }: P) => <SiWordpress size={size} />;
export const SearchConsole = ({ size = 18 }: P) => <SiGooglesearchconsole size={size} />;
export const Sanity = ({ size = 18 }: P) => <SiSanity size={size} />;
