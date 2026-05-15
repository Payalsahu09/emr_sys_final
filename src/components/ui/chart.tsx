"use client";

import * as React from "react";
import * as RechartsPrimitive from "recharts";

import { cn } from "@/lib/utils";

export type ChartConfig = {
	[key: string]: {
		label?: React.ReactNode;
		icon?: React.ComponentType;
		color?: string;
		theme?: {
			light: string;
			dark: string;
		};
	};
};

type ChartContextProps = {
	config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
	const context = React.useContext(ChartContext);

	if (!context) {
		throw new Error("useChart must be used within a <ChartContainer />");
	}

	return context;
}

function ChartContainer({
	id,
	className,
	children,
	config,
	...props
}: React.ComponentProps<"div"> & {
	config: ChartConfig;
	children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"];
}) {
	const uniqueId = React.useId();
	const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`;
	const containerRef = React.useRef<HTMLDivElement>(null);
	const [ready, setReady] = React.useState(false);

	React.useEffect(() => {
		const el = containerRef.current;
		if (!el) return;

		// Check if already has positive dimensions
		const { width, height } = el.getBoundingClientRect();
		if (width > 0 && height > 0) {
			setReady(true);
			return;
		}

		// Wait for positive dimensions via ResizeObserver
		const observer = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const { width: w, height: h } = entry.contentRect;
				if (w > 0 && h > 0) {
					setReady(true);
					observer.disconnect();
					break;
				}
			}
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	return (
		<ChartContext.Provider value={{ config }}>
			<div
				ref={containerRef}
				data-slot="chart"
				data-chart={chartId}
				className={cn(
					"[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border flex w-full min-w-0 min-h-[200px] justify-center text-xs",
					className
				)}
				{...props}
			>
				<ChartStyle id={chartId} config={config} />
				{ready && (
					<RechartsPrimitive.ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
						{children}
					</RechartsPrimitive.ResponsiveContainer>
				)}
			</div>
		</ChartContext.Provider>
	);
}

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
	const colorConfig = Object.entries(config).filter(
		([, value]) => value.theme || value.color
	);

	if (!colorConfig.length) {
		return null;
	}

	return (
		<style
			dangerouslySetInnerHTML={{
				__html: Object.entries({ light: "", dark: ".dark" })
					.map(
						([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
	.map(([key, itemConfig]) => {
		const color = itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ?? itemConfig.color;
		return color ? `  --color-${key}: ${color};` : null;
	})
	.join("\n")}
}
`
					)
					.join("\n"),
			}}
		/>
	);
}

const ChartTooltip = RechartsPrimitive.Tooltip;

type ChartPayloadItem = {
	name?: string;
	value?: number | string;
	dataKey?: string;
	color?: string;
	payload?: Record<string, unknown>;
};

type ChartTooltipContentProps = React.ComponentProps<"div"> & {
	active?: boolean;
	payload?: ChartPayloadItem[];
	label?: React.ReactNode;
	indicator?: "line" | "dot" | "dashed";
	hideLabel?: boolean;
	hideIndicator?: boolean;
	labelClassName?: string;
	formatter?: (
		value: number | string,
		name: string,
		item: ChartPayloadItem,
		index: number,
		payload: Record<string, unknown>
	) => React.ReactNode;
	labelFormatter?: (label: React.ReactNode, payload: ChartPayloadItem[]) => React.ReactNode;
	color?: string;
	nameKey?: string;
	labelKey?: string;
};

function ChartTooltipContent({
	active,
	payload,
	className,
	indicator = "dot",
	hideLabel = false,
	hideIndicator = false,
	label,
	labelFormatter,
	labelClassName,
	formatter,
	color,
	nameKey,
	labelKey,
}: ChartTooltipContentProps) {
	const { config } = useChart();

	const tooltipLabel = React.useMemo(() => {
		if (hideLabel || !payload?.length) {
			return null;
		}

		const [item] = payload;
		const key = `${labelKey ?? item?.dataKey ?? item?.name ?? "value"}`;
		const itemConfig = getPayloadConfigFromPayload(config, item, key);
		const value =
			!labelKey && typeof label === "string"
				? config[label]?.label ?? label
				: itemConfig?.label;

		if (labelFormatter) {
			return (
				<div className={cn("font-medium", labelClassName)}>
					{labelFormatter(value, payload)}
				</div>
			);
		}

		if (!value) {
			return null;
		}

		return <div className={cn("font-medium", labelClassName)}>{value}</div>;
	}, [
		label,
		labelFormatter,
		payload,
		hideLabel,
		labelClassName,
		config,
		labelKey,
	]);

	if (!active || !payload?.length) {
		return null;
	}

	return (
		<div
			className={cn(
				"bg-background grid min-w-32 items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl",
				className
			)}
		>
			{tooltipLabel}
			<div className="grid gap-1.5">
				{payload.map((item, index) => {
					const key = `${nameKey ?? item.name ?? item.dataKey ?? "value"}`;
					const itemConfig = getPayloadConfigFromPayload(config, item, key);
					const indicatorColor = color || (item.payload?.fill as string | undefined) || item.color;

					return (
						<div
							key={item.dataKey ?? index}
							className={cn(
								"flex w-full flex-wrap items-center gap-2",
								indicator === "dot" && "items-center"
							)}
						>
							{formatter && item?.value !== undefined && item.name ? (
								formatter(
									item.value,
									item.name,
									item,
									index,
									item.payload ?? {}
								)
							) : (
								<>
									{itemConfig?.icon ? (
										<itemConfig.icon />
									) : (
										!hideIndicator && (
											<div
												className={cn("shrink-0 rounded-[2px] border-[--color-border] bg-[--color-bg]", {
													"h-2.5 w-2.5": indicator === "dot",
													"w-1": indicator === "line",
													"w-0 border-[1.5px] border-dashed bg-transparent":
														indicator === "dashed",
												})}
												style={
													{
														"--color-bg": indicatorColor,
														"--color-border": indicatorColor,
													} as React.CSSProperties
												}
											/>
										)
									)}
									<div className="flex flex-1 justify-between leading-none">
										<span className="text-muted-foreground">{itemConfig?.label ?? item.name}</span>
										<span className="text-foreground font-mono font-medium tabular-nums">
											{item.value?.toLocaleString()}
										</span>
									</div>
								</>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}

const ChartLegend = RechartsPrimitive.Legend;

type ChartLegendContentProps = React.ComponentProps<"div"> & {
	payload?: Array<{
		value?: string;
		dataKey?: string;
		color?: string;
	}>;
	verticalAlign?: "top" | "bottom";
	hideIcon?: boolean;
	nameKey?: string;
};

function ChartLegendContent({
	className,
	hideIcon = false,
	payload,
	verticalAlign = "bottom",
	nameKey,
}: ChartLegendContentProps) {
	const { config } = useChart();

	if (!payload?.length) {
		return null;
	}

	return (
		<div
			className={cn(
				"flex items-center justify-center gap-4",
				verticalAlign === "top" ? "pb-3" : "pt-3",
				className
			)}
		>
			{payload.map((item) => {
				const key = `${nameKey ?? item.dataKey ?? "value"}`;
				const itemConfig = getPayloadConfigFromPayload(config, item, key);

				return (
					<div key={item.value} className="flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3">
						{itemConfig?.icon && !hideIcon ? (
							<itemConfig.icon />
						) : (
							<div
								className="h-2 w-2 shrink-0 rounded-[2px]"
								style={{ backgroundColor: item.color }}
							/>
						)}
						{itemConfig?.label}
					</div>
				);
			})}
		</div>
	);
}

function getPayloadConfigFromPayload(config: ChartConfig, payload: unknown, key: string) {
	if (typeof payload !== "object" || payload === null) {
		return undefined;
	}

	const payloadObject = payload as Record<string, unknown>;
	let configLabelKey: string = key;

	if (
		key in payloadObject &&
		typeof payloadObject[key] === "string"
	) {
		configLabelKey = payloadObject[key] as string;
	} else if (
		"payload" in payloadObject &&
		typeof payloadObject.payload === "object" &&
		payloadObject.payload !== null &&
		key in (payloadObject.payload as Record<string, unknown>) &&
		typeof (payloadObject.payload as Record<string, unknown>)[key] === "string"
	) {
		configLabelKey = (payloadObject.payload as Record<string, string>)[key];
	}

	return configLabelKey in config
		? config[configLabelKey]
		: key in config
			? config[key]
			: undefined;
}

export {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	ChartLegend,
	ChartLegendContent,
};
