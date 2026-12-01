import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";

type DateRange = "today" | "week" | "month";

interface RangeMetrics {
    readonly label: string;
    readonly periodLabel: string;
    readonly periodPhrase: string;
    readonly cmp: string;
    readonly nightTitle: string;
    readonly k: {
        readonly bookings: string;
        readonly leads: string;
        readonly conv: string;
        readonly bD: string;
        readonly queries: string;
        readonly qNote: string;
        readonly qD: string;
        readonly complaints: string;
        readonly cD: string;
        readonly reminders: string;
        readonly rNote: string;
        readonly rD: string;
    };
    readonly n: {
        readonly chats: string;
        readonly bookings: string;
        readonly missed: string;
        readonly reply: string;
    };
    readonly s: {
        readonly reply: string;
        readonly self: string;
        readonly after: string;
        readonly value: string;
    };
    readonly funnel: readonly number[];
    readonly sp: {
        readonly b: readonly number[];
        readonly q: readonly number[];
        readonly c: readonly number[];
        readonly r: readonly number[];
    };
}

interface HourlyBar {
    readonly height: string;
    readonly color: string;
    readonly label: string;
    readonly title: string;
}

interface FunnelItem {
    readonly label: string;
    readonly value: string;
    readonly pct: string;
    readonly color: string;
}

interface ConversationRow {
    readonly initials: string;
    readonly name: string;
    readonly topic: string;
    readonly status: string;
    readonly time: string;
    readonly isNight: boolean;
    readonly bg: string;
    readonly fg: string;
}

interface AttentionIssue {
    readonly name: string;
    readonly tag: string;
    readonly text: string;
    readonly time: string;
}

interface TopicItem {
    readonly label: string;
    readonly pct: string;
    readonly widthPct: string;
}

interface ReminderItem {
    readonly time: string;
    readonly day: string;
    readonly name: string;
    readonly treatment: string;
    readonly status: string;
    readonly bg: string;
    readonly fg: string;
}

const ACCENT_COLOR = "#0B7A5C";

const DATA_BY_RANGE: Record<DateRange, RangeMetrics> = {
    today: {
        label: "Today",
        periodLabel: "today",
        periodPhrase: "last night and today",
        cmp: "vs yesterday",
        nightTitle: "Last night, while the clinic was closed",
        k: {
            bookings: "14",
            leads: "52",
            conv: "27%",
            bD: "+4",
            queries: "126",
            qNote: "across 98 chats",
            qD: "+18%",
            complaints: "3",
            cD: "−2",
            reminders: "48",
            rNote: "for upcoming sessions",
            rD: "+6",
        },
        n: { chats: "41", bookings: "6", missed: "0", reply: "6 sec" },
        s: { reply: "6 sec", self: "91%", after: "33%", value: "Rs 186,000" },
        funnel: [52, 39, 21, 14],
        sp: {
            b: [8, 10, 9, 12, 11, 10, 14],
            q: [92, 101, 97, 110, 104, 107, 126],
            c: [5, 4, 6, 3, 5, 5, 3],
            r: [40, 44, 39, 46, 42, 42, 48],
        },
    },
    week: {
        label: "7 days",
        periodLabel: "last 7 days",
        periodPhrase: "over the last 7 days",
        cmp: "vs last week",
        nightTitle: "Overnight hours, last 7 days",
        k: {
            bookings: "87",
            leads: "341",
            conv: "26%",
            bD: "+12",
            queries: "812",
            qNote: "across 604 chats",
            qD: "+9%",
            complaints: "11",
            cD: "−3",
            reminders: "296",
            rNote: "for upcoming sessions",
            rD: "+21",
        },
        n: { chats: "274", bookings: "38", missed: "0", reply: "7 sec" },
        s: { reply: "7 sec", self: "89%", after: "34%", value: "Rs 1,142,000" },
        funnel: [341, 252, 131, 87],
        sp: {
            b: [62, 70, 66, 71, 75, 80, 87],
            q: [690, 712, 705, 744, 760, 781, 812],
            c: [16, 15, 14, 15, 13, 14, 11],
            r: [240, 251, 262, 270, 268, 275, 296],
        },
    },
    month: {
        label: "30 days",
        periodLabel: "last 30 days",
        periodPhrase: "over the last 30 days",
        cmp: "vs previous 30 days",
        nightTitle: "Overnight hours, last 30 days",
        k: {
            bookings: "362",
            leads: "1,420",
            conv: "25%",
            bD: "+48",
            queries: "3,486",
            qNote: "across 2,571 chats",
            qD: "+14%",
            complaints: "37",
            cD: "−4",
            reminders: "1,264",
            rNote: "for upcoming sessions",
            rD: "+132",
        },
        n: { chats: "1,180", bookings: "151", missed: "0", reply: "7 sec" },
        s: { reply: "7 sec", self: "90%", after: "35%", value: "Rs 4.7M" },
        funnel: [1420, 1032, 548, 362],
        sp: {
            b: [270, 285, 300, 296, 320, 341, 362],
            q: [2900, 3010, 3080, 3150, 3260, 3390, 3486],
            c: [48, 46, 44, 45, 41, 40, 37],
            r: [1010, 1060, 1100, 1130, 1180, 1220, 1264],
        },
    },
};

const HOURLY_ACTIVITY: readonly number[] = [
    7, 5, 3, 2, 1, 1, 2, 4, 7, 7, 8, 8, 7, 6, 7, 7, 6, 7, 8, 9, 10, 9, 9, 8,
];

const PEAK_HOURLY_MESSAGES = 10;

const FUNNEL_STAGE_NAMES: readonly string[] = [
    "New leads",
    "Got prices and open slots",
    "Picked a time",
    "Booked and confirmed",
];

const FUNNEL_STAGE_COLORS: readonly string[] = [
    "#B9D9CD",
    "#8DC3AF",
    "#4FA486",
    ACCENT_COLOR,
];

function calculateSparklinePoints(values: readonly number[]): string {
    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);
    const spanValue = maxValue - minValue || 1;
    const lastIndex = values.length - 1;

    const points = values.map((value, index) => {
        const xCoordinate = Math.round(index * (116 / lastIndex)) + 2;
        const normalized = (value - minValue) / spanValue;
        const yCoordinate = Math.round(32 - normalized * 28);

        return `${xCoordinate},${yCoordinate}`;
    });

    const result = points.join(" ");

    return result;
}

function getHourName(hour: number): string {
    const period = hour < 12 ? "AM" : "PM";
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;

    return `${hour12} ${period}`;
}

@Component({
    selector: "app-dashboard",
    imports: [RouterLink],
    templateUrl: "./dashboard.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "block min-h-screen bg-[#F4F6F5] text-[#10201B]" },
})
export class Dashboard {
    private readonly router = inject(Router);

    readonly selectedRange = signal<DateRange>("today");

    readonly currentMetrics = computed<RangeMetrics>(() => {
        const activeRangeKey = this.selectedRange();
        const data = DATA_BY_RANGE[activeRangeKey];

        return data;
    });

    readonly sparklinePointsB = computed<string>(() => {
        const metrics = this.currentMetrics();
        const points = calculateSparklinePoints(metrics.sp.b);

        return points;
    });

    readonly sparklinePointsQ = computed<string>(() => {
        const metrics = this.currentMetrics();
        const points = calculateSparklinePoints(metrics.sp.q);

        return points;
    });

    readonly sparklinePointsC = computed<string>(() => {
        const metrics = this.currentMetrics();
        const points = calculateSparklinePoints(metrics.sp.c);

        return points;
    });

    readonly sparklinePointsR = computed<string>(() => {
        const metrics = this.currentMetrics();
        const points = calculateSparklinePoints(metrics.sp.r);

        return points;
    });

    readonly funnelStages = computed<readonly FunnelItem[]>(() => {
        const metrics = this.currentMetrics();
        const initialCount = metrics.funnel[0];

        const stages = metrics.funnel.map((count, index) => {
            const percentageValue = Math.round((count / initialCount) * 100);
            const percentageString = `${percentageValue}%`;
            const formattedValue = count.toLocaleString("en-US");

            const item: FunnelItem = {
                label: FUNNEL_STAGE_NAMES[index],
                value: formattedValue,
                pct: percentageString,
                color: FUNNEL_STAGE_COLORS[index],
            };

            return item;
        });

        return stages;
    });

    readonly hourlyBars: readonly HourlyBar[] = HOURLY_ACTIVITY.map(
        (activityCount, hour) => {
            const isClosedHour = hour >= 22 || hour < 9;
            const barHeightPercentage =
                Math.max(
                    4,
                    Math.round((activityCount / PEAK_HOURLY_MESSAGES) * 100)
                ) + "%";
            const barColor = isClosedHour ? "#2E3C8C" : "#A9D3C3";
            const formattedHour = getHourName(hour);
            const statusSuffix = isClosedHour
                ? " · clinic closed"
                : " · clinic open";
            const tooltipTitle = `${formattedHour}${statusSuffix}`;

            let displayLabel = "";

            if (hour === 0) {
                displayLabel = "12a";
            } else if (hour === 6) {
                displayLabel = "6a";
            } else if (hour === 12) {
                displayLabel = "12p";
            } else if (hour === 18) {
                displayLabel = "6p";
            }

            const bar: HourlyBar = {
                height: barHeightPercentage,
                color: barColor,
                label: displayLabel,
                title: tooltipTitle,
            };

            return bar;
        }
    );

    readonly conversations: readonly ConversationRow[] = [
        {
            initials: "AK",
            name: "Ayesha K.",
            topic: "HydraFacial, Saturday slot",
            status: "Booked",
            time: "2:14 AM",
            isNight: true,
            bg: "#E3F3EC",
            fg: "#0A5E47",
        },
        {
            initials: "MT",
            name: "Mehwish T.",
            topic: "Acne scar consultation",
            status: "Booked",
            time: "12:31 AM",
            isNight: true,
            bg: "#E3F3EC",
            fg: "#0A5E47",
        },
        {
            initials: "SR",
            name: "Sana R.",
            topic: "Redness after chemical peel",
            status: "Sent to doctor",
            time: "11:52 PM",
            isNight: true,
            bg: "#FDEBD3",
            fg: "#8A3C05",
        },
        {
            initials: "HJ",
            name: "Hamza J.",
            topic: "Laser hair removal price",
            status: "Answered",
            time: "1:47 AM",
            isNight: true,
            bg: "#EEF2F0",
            fg: "#33433E",
        },
        {
            initials: "BA",
            name: "Bilal A.",
            topic: "PRP hair therapy, session 3",
            status: "Reminder sent",
            time: "9:00 AM",
            isNight: false,
            bg: "#ECEBFA",
            fg: "#3A2E8C",
        },
        {
            initials: "HS",
            name: "Hira S.",
            topic: "Clinic timings on Sunday",
            status: "Answered",
            time: "9:12 AM",
            isNight: false,
            bg: "#EEF2F0",
            fg: "#33433E",
        },
    ];

    readonly issues: readonly AttentionIssue[] = [
        {
            name: "Sana R.",
            tag: "Skin reaction",
            text: "My skin is red and itchy since the peel yesterday. Is this normal?",
            time: "Last night, 11:52 PM · sent to doctor",
        },
        {
            name: "Usman F.",
            tag: "Billing",
            text: "I think I was charged twice for my last laser session.",
            time: "Today, 8:40 AM · sent to front desk",
        },
        {
            name: "Zara M.",
            tag: "Waiting time",
            text: "I waited 40 minutes past my appointment time on Friday.",
            time: "Today, 9:05 AM · sent to manager",
        },
    ];

    readonly topics: readonly TopicItem[] = [
        { label: "Treatment prices", pct: "34%", widthPct: "100%" },
        { label: "Available slots", pct: "22%", widthPct: "65%" },
        { label: "Laser hair removal", pct: "14%", widthPct: "41%" },
        { label: "Location and timings", pct: "12%", widthPct: "35%" },
        { label: "Aftercare advice", pct: "9%", widthPct: "26%" },
        { label: "Other", pct: "9%", widthPct: "26%" },
    ];

    readonly reminders: readonly ReminderItem[] = [
        {
            time: "11 AM",
            day: "Tomorrow",
            name: "Bilal A.",
            treatment: "PRP hair therapy · session 3 of 6",
            status: "Confirmed",
            bg: "#E3F3EC",
            fg: "#0A5E47",
        },
        {
            time: "1:30 PM",
            day: "Tomorrow",
            name: "Ayesha K.",
            treatment: "HydraFacial · monthly",
            status: "Confirmed",
            bg: "#E3F3EC",
            fg: "#0A5E47",
        },
        {
            time: "4 PM",
            day: "Tomorrow",
            name: "Fatima N.",
            treatment: "Laser hair removal · session 5 of 8",
            status: "Scheduled",
            bg: "#EEF2F0",
            fg: "#33433E",
        },
        {
            time: "6:15 PM",
            day: "Tomorrow",
            name: "Omar J.",
            treatment: "Chemical peel · follow-up",
            status: "Scheduled",
            bg: "#EEF2F0",
            fg: "#33433E",
        },
    ];

    onSelectRange(rangeKey: DateRange): void {
        this.selectedRange.set(rangeKey);
    }

    navigateToDemo(): void {
        this.router.navigate(["/demo"]);
    }
}
