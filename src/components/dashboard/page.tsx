"use client";

import { Activity, BedDouble, CalendarClock, CircleCheckBig, Users, TrendingUp, Heart, Shield, Clock } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, XAxis, Area, AreaChart } from "recharts";
import { motion } from "framer-motion";

import {
	ChartContainer,
	ChartLegend,
	ChartLegendContent,
	ChartTooltip,
	ChartTooltipContent,
	type ChartConfig,
} from "@/components/ui/chart";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

function render3DBarShape(props: any) {
	const { fill, x, y, width, height } = props;
	const depth = 8;
	return (
		<g>
			<path d={`M ${x} ${y} h ${width} v ${height} h ${-width} z`} fill={fill} />
			<path
				d={`M ${x + width} ${y} l ${depth} ${-depth} v ${height} l ${-depth} ${depth} z`}
				fill="rgba(15, 23, 42, 0.18)"
			/>
			<path
				d={`M ${x} ${y} l ${depth} ${-depth} h ${width} l ${-depth} ${depth} z`}
				fill="rgba(255, 255, 255, 0.22)"
			/>
		</g>
	);
}

export type DashboardTotals = {
	totalPatients: number;
	opdToday: number;
	completedToday: number;
	activeIpd: number;
	appointmentsToday: number;
	revenueToday: number;
};

export type DashboardTrendPoint = {
	date: string;
	label: string;
	total: number;
	completed: number;
	revenue: number;
};

export type DashboardBreakdownPoint = {
	label: string;
	value: number;
	fill: string;
};

type DashboardPageProps = {
	userEmail: string;
	totals: DashboardTotals;
	opdTrend: DashboardTrendPoint[];
	queueStatus: DashboardBreakdownPoint[];
	genderMix: DashboardBreakdownPoint[];
};

const opdTrendConfig = {
	total: {
		label: "Registered",
		color: "var(--chart-1)",
	},
	completed: {
		label: "Completed",
		color: "var(--chart-2)",
	},
} satisfies ChartConfig;

const revenueConfig = {
	revenue: {
		label: "Revenue",
		color: "var(--chart-3)",
	},
} satisfies ChartConfig;

const queueStatusConfig = {
	queue: {
		label: "Queue",
	},
	WAITING: {
		label: "Waiting",
		color: "var(--chart-1)",
	},
	IN_PROGRESS: {
		label: "In Progress",
		color: "var(--chart-3)",
	},
	COMPLETED: {
		label: "Completed",
		color: "var(--chart-2)",
	},
} satisfies ChartConfig;

const genderConfig = {
	gender: {
		label: "Patients",
	},
	MALE: {
		label: "Male",
		color: "var(--chart-1)",
	},
	FEMALE: {
		label: "Female",
		color: "var(--chart-2)",
	},
	OTHER: {
		label: "Other",
		color: "var(--chart-4)",
	},
	UNKNOWN: {
		label: "Unknown",
		color: "var(--chart-5)",
	},
} satisfies ChartConfig;

function formatCurrency(value: number) {
	return new Intl.NumberFormat("en-IN", {
		style: "currency",
		currency: "INR",
		maximumFractionDigits: 0,
	}).format(value);
}

const glassPanelClass =
	"border border-white/60 bg-gradient-to-br from-white/85 via-sky-50/60 to-indigo-50/55 shadow-[0_12px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl";

const statCardClass =
	"group/card relative gap-4 overflow-hidden border border-white/65 shadow-[0_10px_32px_rgba(14,116,144,0.14)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_38px_rgba(14,116,144,0.2)] before:pointer-events-none before:absolute before:inset-y-0 before:left-[-65%] before:w-1/2 before:rotate-12 before:bg-gradient-to-r before:from-transparent before:via-white/65 before:to-transparent before:opacity-0 before:transition-all before:duration-500 group-hover/card:before:left-[120%] group-hover/card:before:opacity-100";

const patientCardMood = "bg-gradient-to-br from-white/92 via-sky-50/85 to-blue-100/65";
const opdCardMood = "bg-gradient-to-br from-white/92 via-cyan-50/85 to-teal-100/65";
const appointmentCardMood = "bg-gradient-to-br from-white/92 via-indigo-50/85 to-blue-100/70";
const ipdCardMood = "bg-gradient-to-br from-white/92 via-violet-50/85 to-indigo-100/65";
const completedCardMood = "bg-gradient-to-br from-white/92 via-emerald-50/85 to-teal-100/65";
const revenueCardMood = "bg-gradient-to-br from-white/92 via-amber-50/85 to-orange-100/65";

const chartCardClass =
	"border-white/60 bg-gradient-to-br from-white/90 via-sky-50/55 to-indigo-100/45 shadow-[0_10px_34px_rgba(37,99,235,0.12)] backdrop-blur-xl";

const chartCanvasClass =
	"w-full rounded-xl border border-white/70 bg-white/55 p-2 shadow-inner shadow-slate-100";

export default function DashboardPage({
	userEmail,
	totals,
	opdTrend,
	queueStatus,
	genderMix,
}: DashboardPageProps) {
	return (
		<main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-4 md:p-6">
			{/* Animated background elements */}
			<div className="fixed inset-0 -z-10 overflow-hidden">
				<motion.div
					className="absolute top-20 left-20 w-96 h-96 bg-gradient-to-r from-blue-400/10 to-purple-400/10 rounded-full blur-3xl"
					animate={{
						scale: [1, 1.2, 1],
						opacity: [0.3, 0.6, 0.3],
					}}
					transition={{
						duration: 8,
						repeat: Infinity,
						ease: "easeInOut",
					}}
				/>
				<motion.div
					className="absolute bottom-20 right-20 w-80 h-80 bg-gradient-to-r from-indigo-400/10 to-pink-400/10 rounded-full blur-3xl"
					animate={{
						scale: [1.2, 1, 1.2],
						opacity: [0.4, 0.7, 0.4],
					}}
					transition={{
						duration: 6,
						repeat: Infinity,
						ease: "easeInOut",
						delay: 2,
					}}
				/>
				{/* Medical cross pattern */}
				<div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 opacity-5">
					<div className="relative">
						<div className="w-32 h-8 bg-blue-600 rounded-full"></div>
						<div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-32 bg-blue-600 rounded-full"></div>
					</div>
				</div>
			</div>

			{/* Welcome Banner */}
			<motion.div
				className="mb-8 rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 p-8 text-white relative overflow-hidden"
				initial={{ opacity: 0, y: -30 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.8 }}
			>
				{/* Animated background pattern */}
				<div className="absolute inset-0 opacity-20">
					<div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2240%22%20height%3D%2240%22%20viewBox%3D%220%200%2040%2040%22%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%3E%3Cg%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.1%22%3E%3Cpath%20d%3D%22M20%2020c0-5.5-4.5-10-10-10s-10%204.5-10%2010%204.5%2010%2010%2010%2010-4.5%2010-10zm10%200c0-5.5-4.5-10-10-10s-10%204.5-10%2010%204.5%2010%2010%2010%2010-4.5%2010-10z%22/%3E%3C/g%3E%3C/svg%3E')] bg-repeat"></div>
				</div>

				{/* Floating elements */}
				<motion.div
					className="absolute top-4 right-8 text-white/30"
					animate={{ y: [0, -10, 0] }}
					transition={{ duration: 3, repeat: Infinity }}
				>
					<Heart size={32} />
				</motion.div>
				<motion.div
					className="absolute bottom-4 left-8 text-white/20"
					animate={{ y: [0, 10, 0] }}
					transition={{ duration: 4, repeat: Infinity, delay: 1 }}
				>
					<Activity size={28} />
				</motion.div>

				<div className="relative z-10">
					<motion.div
						className="flex items-center gap-3 mb-4"
						initial={{ opacity: 0, x: -20 }}
						animate={{ opacity: 1, x: 0 }}
						transition={{ delay: 0.2 }}
					>
						<motion.div
							className="p-3 bg-white/20 rounded-2xl backdrop-blur-sm"
							whileHover={{ scale: 1.1, rotate: 5 }}
						>
							<Shield className="w-8 h-8 text-white" />
						</motion.div>
						<div>
							<h1 className="text-3xl md:text-4xl font-bold">Welcome to EMR Dashboard</h1>
							<p className="text-blue-100 mt-1">Advanced Healthcare Management System</p>
						</div>
					</motion.div>

					<motion.div
						className="grid md:grid-cols-3 gap-6 mt-6"
						initial={{ opacity: 0, y: 20 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ delay: 0.4 }}
					>
						<div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4">
							<div className="flex items-center gap-2 mb-2">
								<Users className="w-5 h-5 text-blue-200" />
								<span className="font-semibold">Patient Care</span>
							</div>
							<p className="text-blue-100 text-sm">Comprehensive patient management and care tracking</p>
						</div>
						<div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4">
							<div className="flex items-center gap-2 mb-2">
								<Activity className="w-5 h-5 text-green-200" />
								<span className="font-semibold">Real-time Monitoring</span>
							</div>
							<p className="text-blue-100 text-sm">Live updates on hospital operations and metrics</p>
						</div>
						<div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4">
							<div className="flex items-center gap-2 mb-2">
								<Shield className="w-5 h-5 text-purple-200" />
								<span className="font-semibold">Secure & Compliant</span>
							</div>
							<p className="text-blue-100 text-sm">HIPAA compliant with advanced security measures</p>
						</div>
					</motion.div>
				</div>
			</motion.div>

			{/* Header Section */}
			<motion.section
				className={`rounded-3xl p-6 md:p-8 ${glassPanelClass} mb-8`}
				initial={{ opacity: 0, y: -20 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.6 }}
			>
				<motion.div
					initial={{ opacity: 0, x: -20 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ delay: 0.2 }}
				>
					<p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-600/80 bg-blue-100/50 px-3 py-1 rounded-full inline-block">
						🏥 Hospital Overview
					</p>
				</motion.div>

				<motion.h1
					className="mt-4 text-3xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent"
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 0.3 }}
				>
					Operational Dashboard
				</motion.h1>

				<motion.p
					className="mt-3 text-base text-slate-600 max-w-2xl"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ delay: 0.4 }}
				>
					Real-time insights into patient care, appointments, and hospital performance metrics.
				</motion.p>

				<motion.div
					className="mt-4 flex items-center gap-2"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ delay: 0.5 }}
				>
					<div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
					<p className="text-sm text-slate-500">Signed in as <span className="font-medium text-slate-700">{userEmail}</span></p>
				</motion.div>
			</motion.section>

			{/* Stats Cards Grid */}
			<motion.section
				className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 mb-8"
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={{ delay: 0.6 }}
			>
				<motion.div
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 0.7 }}
				>
					<Card className={`${statCardClass} ${patientCardMood} group`}>
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<CardDescription className="text-slate-600 font-medium">Total Patients</CardDescription>
								<motion.div
									whileHover={{ scale: 1.1, rotate: 5 }}
									className="p-2 bg-blue-100/50 rounded-lg"
								>
									<Users className="h-5 w-5 text-blue-600" />
								</motion.div>
							</div>
							<CardTitle className="text-4xl font-bold text-slate-900 mt-2">
								{totals.totalPatients.toLocaleString()}
							</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							<div className="flex items-center gap-2 text-sm text-slate-600">
								<TrendingUp className="h-4 w-4 text-green-600" />
								<span>Active in EMR system</span>
							</div>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 0.8 }}
				>
					<Card className={`${statCardClass} ${opdCardMood} group`}>
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<CardDescription className="text-slate-600 font-medium">OPD Today</CardDescription>
								<motion.div
									whileHover={{ scale: 1.1, rotate: -5 }}
									className="p-2 bg-cyan-100/50 rounded-lg"
								>
									<Activity className="h-5 w-5 text-cyan-600" />
								</motion.div>
							</div>
							<CardTitle className="text-4xl font-bold text-slate-900 mt-2">
								{totals.opdToday.toLocaleString()}
							</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							<div className="flex items-center gap-2 text-sm text-slate-600">
								<CircleCheckBig className="h-4 w-4 text-emerald-600" />
								<span>{totals.completedToday.toLocaleString()} completed</span>
							</div>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 0.9 }}
				>
					<Card className={`${statCardClass} ${appointmentCardMood} group`}>
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<CardDescription className="text-slate-600 font-medium">Appointments Today</CardDescription>
								<motion.div
									whileHover={{ scale: 1.1, rotate: 5 }}
									className="p-2 bg-indigo-100/50 rounded-lg"
								>
									<CalendarClock className="h-5 w-5 text-indigo-600" />
								</motion.div>
							</div>
							<CardTitle className="text-4xl font-bold text-slate-900 mt-2">
								{totals.appointmentsToday.toLocaleString()}
							</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							<div className="flex items-center gap-2 text-sm text-slate-600">
								<Clock className="h-4 w-4 text-blue-600" />
								<span>Scheduled visits</span>
							</div>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 1.0 }}
				>
					<Card className={`${statCardClass} ${ipdCardMood} group`}>
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<CardDescription className="text-slate-600 font-medium">Active IPD</CardDescription>
								<motion.div
									whileHover={{ scale: 1.1, rotate: -5 }}
									className="p-2 bg-violet-100/50 rounded-lg"
								>
									<BedDouble className="h-5 w-5 text-violet-600" />
								</motion.div>
							</div>
							<CardTitle className="text-4xl font-bold text-slate-900 mt-2">
								{totals.activeIpd.toLocaleString()}
							</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							<div className="flex items-center gap-2 text-sm text-slate-600">
								<Heart className="h-4 w-4 text-red-500" />
								<span>Occupied beds</span>
							</div>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 1.1 }}
				>
					<Card className={`${statCardClass} ${completedCardMood} group`}>
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<CardDescription className="text-slate-600 font-medium">Completed Today</CardDescription>
								<motion.div
									whileHover={{ scale: 1.1, rotate: 5 }}
									className="p-2 bg-emerald-100/50 rounded-lg"
								>
									<CircleCheckBig className="h-5 w-5 text-emerald-600" />
								</motion.div>
							</div>
							<CardTitle className="text-4xl font-bold text-slate-900 mt-2">
								{totals.completedToday.toLocaleString()}
							</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							<div className="flex items-center gap-2 text-sm text-slate-600">
								<Shield className="h-4 w-4 text-green-600" />
								<span>Successfully treated</span>
							</div>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 1.2 }}
				>
					<Card className={`${statCardClass} ${revenueCardMood} group`}>
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<CardDescription className="text-slate-600 font-medium">Revenue Today</CardDescription>
								<motion.div
									whileHover={{ scale: 1.1, rotate: -5 }}
									className="p-2 bg-amber-100/50 rounded-lg"
								>
									<TrendingUp className="h-5 w-5 text-amber-600" />
								</motion.div>
							</div>
							<CardTitle className="text-4xl font-bold text-slate-900 mt-2">
								{formatCurrency(totals.revenueToday)}
							</CardTitle>
						</CardHeader>
						<CardContent className="pt-0">
							<div className="flex items-center gap-2 text-sm text-slate-600">
								<span className="text-green-600 font-medium">+12.5%</span>
								<span>from yesterday</span>
							</div>
						</CardContent>
					</Card>
				</motion.div>
			</motion.section>

			{/* Charts Section */}
			<motion.section
				className="grid gap-6 xl:grid-cols-5 mb-8"
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={{ delay: 1.4 }}
			>
				<motion.div
					className="xl:col-span-3"
					initial={{ opacity: 0, x: -20 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ delay: 1.5 }}
				>
					<Card className={`${chartCardClass} group hover:shadow-2xl transition-all duration-500`}>
						<CardHeader className="pb-4">
							<div className="flex items-center gap-3">
								<motion.div
									className="p-2 bg-blue-100/50 rounded-lg"
									whileHover={{ scale: 1.1, rotate: 5 }}
								>
									<Activity className="h-5 w-5 text-blue-600" />
								</motion.div>
								<div>
									<CardTitle className="text-slate-900 text-xl">Weekly OPD Trend</CardTitle>
									<CardDescription className="text-slate-600">Daily registrations vs completed visits</CardDescription>
								</div>
							</div>
						</CardHeader>
						<CardContent>
							<ChartContainer config={opdTrendConfig} className={`h-[320px] !aspect-auto ${chartCanvasClass} group-hover:scale-[1.02] transition-transform duration-500`}>
								<BarChart accessibilityLayer data={opdTrend}>
							<defs>
								<linearGradient id="barTotalGradient" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
									<stop offset="100%" stopColor="#2563eb" stopOpacity="0.85" />
								</linearGradient>
								<linearGradient id="barCompletedGradient" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stopColor="#4ade80" stopOpacity="0.95" />
									<stop offset="100%" stopColor="#16a34a" stopOpacity="0.85" />
								</linearGradient>
								{/* 3D Shadow filter */}
								<filter id="3dShadow" x="-20%" y="-20%" width="140%" height="140%">
									<feDropShadow dx="3" dy="3" stdDeviation="2" floodOpacity="0.3" />
								</filter>
							</defs>
									<CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.3)" />
									<XAxis
										dataKey="label"
										tickLine={false}
										axisLine={false}
										tickMargin={8}
										className="text-slate-600"
									/>
									<ChartTooltip
										cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
										content={
											<ChartTooltipContent
												labelFormatter={(_, payload) => String(payload?.[0]?.payload?.date ?? "")}
												className="bg-white/95 backdrop-blur-sm border border-slate-200/50 shadow-lg"
											/>
										}
									/>
									<Bar
										dataKey="total"
										fill="url(#barTotalGradient)"
										radius={[6, 6, 0, 0]}
										className="hover:opacity-80 transition-opacity"
										filter="url(#3dShadow)"
										shape={(props: any) => {
											const { x, y, width, height, fill } = props;
											const depth = 6;
											return (
												<g>
													{/* Main bar */}
													<rect x={x} y={y} width={width} height={height} fill={fill} rx={4} />
													{/* 3D side */}
													<path
														d={`M ${x + width} ${y} l ${depth} ${-depth} v ${height} l ${-depth} ${depth} z`}
														fill="rgba(30, 64, 175, 0.25)"
													/>
													{/* 3D top */}
													<path
														d={`M ${x} ${y} l ${depth} ${-depth} h ${width} l ${-depth} ${depth} z`}
														fill="rgba(255, 255, 255, 0.35)"
													/>
												</g>
											);
										}}
									/>
									<Bar
										dataKey="completed"
										fill="url(#barCompletedGradient)"
										radius={[6, 6, 0, 0]}
										className="hover:opacity-80 transition-opacity"
										filter="url(#3dShadow)"
										shape={(props: any) => {
											const { x, y, width, height, fill } = props;
											const depth = 6;
											return (
												<g>
													<rect x={x} y={y} width={width} height={height} fill={fill} rx={4} />
													<path
														d={`M ${x + width} ${y} l ${depth} ${-depth} v ${height} l ${-depth} ${depth} z`}
														fill="rgba(21, 128, 61, 0.25)"
													/>
													<path
														d={`M ${x} ${y} l ${depth} ${-depth} h ${width} l ${-depth} ${depth} z`}
														fill="rgba(255, 255, 255, 0.35)"
													/>
												</g>
											);
										}}
									/>
									<ChartLegend content={<ChartLegendContent />} />
								</BarChart>
							</ChartContainer>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					className="xl:col-span-2"
					initial={{ opacity: 0, x: 20 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ delay: 1.6 }}
				>
					<Card className={`${chartCardClass} group hover:shadow-2xl transition-all duration-500`}>
						<CardHeader className="pb-4">
							<div className="flex items-center gap-3">
								<motion.div
									className="p-2 bg-emerald-100/50 rounded-lg"
									whileHover={{ scale: 1.1, rotate: -5 }}
								>
									<Clock className="h-5 w-5 text-emerald-600" />
								</motion.div>
								<div>
									<CardTitle className="text-slate-900 text-xl">Today's Queue Status</CardTitle>
									<CardDescription className="text-slate-600">Current load distribution</CardDescription>
								</div>
							</div>
						</CardHeader>
						<CardContent>
							<ChartContainer config={queueStatusConfig} className={`h-[320px] !aspect-auto ${chartCanvasClass} group-hover:scale-[1.02] transition-transform duration-500`}>
								<PieChart accessibilityLayer>
									<defs>
										{/* 3D gradient for pie slices */}
										<filter id="pie3dShadow" x="-50%" y="-50%" width="200%" height="200%">
											<feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity="0.25" />
										</filter>
									</defs>
									<ChartTooltip
										content={
											<ChartTooltipContent
												nameKey="label"
												hideLabel
												className="bg-white/95 backdrop-blur-sm border border-slate-200/50 shadow-lg"
											/>
										}
									/>
									<Pie
										data={queueStatus}
										dataKey="value"
										nameKey="label"
										innerRadius={60}
										outerRadius={100}
										strokeWidth={4}
										className="hover:opacity-90 transition-opacity"
										animationBegin={0}
										animationDuration={1500}
										filter="url(#pie3dShadow)"
									/>
									<ChartLegend
										content={<ChartLegendContent nameKey="label" className="-translate-y-1 flex-wrap gap-2" />}
									/>
								</PieChart>
							</ChartContainer>
						</CardContent>
					</Card>
				</motion.div>
			</motion.section>

			{/* Second Charts Row */}
			<motion.section
				className="grid gap-6 xl:grid-cols-5"
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={{ delay: 1.8 }}
			>
				<motion.div
					className="xl:col-span-3"
					initial={{ opacity: 0, x: -20 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ delay: 1.9 }}
				>
					<Card className={`${chartCardClass} group hover:shadow-2xl transition-all duration-500`}>
						<CardHeader className="pb-4">
							<div className="flex items-center gap-3">
								<motion.div
									className="p-2 bg-amber-100/50 rounded-lg"
									whileHover={{ scale: 1.1, rotate: 5 }}
								>
									<TrendingUp className="h-5 w-5 text-amber-600" />
								</motion.div>
								<div>
									<CardTitle className="text-slate-900 text-xl">Weekly Billing Trend</CardTitle>
									<CardDescription className="text-slate-600">Revenue from OPD + IPD bills</CardDescription>
								</div>
							</div>
						</CardHeader>
						<CardContent>
							<ChartContainer config={revenueConfig} className={`h-[300px] !aspect-auto ${chartCanvasClass} group-hover:scale-[1.02] transition-transform duration-500`}>
								<LineChart accessibilityLayer data={opdTrend} margin={{ left: 12, right: 12 }}>
									<defs>
										<linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
											<stop offset="0%" stopColor="#f59e0b" stopOpacity="0.5" />
											<stop offset="100%" stopColor="#f59e0b" stopOpacity="0.05" />
										</linearGradient>
										<filter id="line3dShadow" x="-20%" y="-20%" width="140%" height="140%">
											<feDropShadow dx="2" dy="3" stdDeviation="2" floodOpacity="0.3" />
										</filter>
									</defs>
									<CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.3)" />
									<XAxis
										dataKey="label"
										tickLine={false}
										axisLine={false}
										tickMargin={8}
										className="text-slate-600"
									/>
									<ChartTooltip
										cursor={{ stroke: 'var(--color-revenue)', strokeWidth: 2 }}
										content={
											<ChartTooltipContent
												labelFormatter={(_, payload) => String(payload?.[0]?.payload?.date ?? "")}
												formatter={(value) => formatCurrency(Number(value))}
												className="bg-white/95 backdrop-blur-sm border border-slate-200/50 shadow-lg"
											/>
										}
									/>
									{/* 3D Area fill - use different key to avoid duplicate tooltip keys */}
									<Area
										type="monotone"
										dataKey="revenueArea"
										stroke="none"
										fill="url(#revenueGradient)"
										animationDuration={1500}
									/>
									<Line
										type="monotone"
										dataKey="revenue"
										stroke="url(#revenueGradient)"
										strokeWidth={4}
										dot={{ fill: '#f59e0b', strokeWidth: 2, r: 5, stroke: '#fff' }}
										activeDot={{ r: 8, stroke: '#f59e0b', strokeWidth: 2, fill: '#fff' }}
										className="hover:opacity-80 transition-opacity"
										filter="url(#line3dShadow)"
									/>
								</LineChart>
							</ChartContainer>
						</CardContent>
					</Card>
				</motion.div>

				<motion.div
					className="xl:col-span-2"
					initial={{ opacity: 0, x: 20 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ delay: 2.0 }}
				>
					<Card className={`${chartCardClass} group hover:shadow-2xl transition-all duration-500`}>
						<CardHeader className="pb-4">
							<div className="flex items-center gap-3">
								<motion.div
									className="p-2 bg-purple-100/50 rounded-lg"
									whileHover={{ scale: 1.1, rotate: -5 }}
								>
									<Users className="h-5 w-5 text-purple-600" />
								</motion.div>
								<div>
									<CardTitle className="text-slate-900 text-xl">Patient Gender Mix</CardTitle>
									<CardDescription className="text-slate-600">Distribution across all records</CardDescription>
								</div>
							</div>
						</CardHeader>
						<CardContent>
							<ChartContainer config={genderConfig} className={`h-[300px] !aspect-auto ${chartCanvasClass} group-hover:scale-[1.02] transition-transform duration-500`}>
								<PieChart accessibilityLayer>
									<defs>
										<filter id="genderPie3dShadow" x="-50%" y="-50%" width="200%" height="200%">
											<feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity="0.2" />
										</filter>
									</defs>
									<ChartTooltip
										content={
											<ChartTooltipContent
												nameKey="label"
												hideLabel
												className="bg-white/95 backdrop-blur-sm border border-slate-200/50 shadow-lg"
											/>
										}
									/>
									<Pie
										data={genderMix}
										dataKey="value"
										nameKey="label"
										innerRadius={50}
										outerRadius={90}
										strokeWidth={3}
										className="hover:opacity-90 transition-opacity"
										animationBegin={0}
										animationDuration={1500}
										filter="url(#genderPie3dShadow)"
									/>
									<ChartLegend
										content={<ChartLegendContent nameKey="label" className="-translate-y-1 flex-wrap gap-2" />}
									/>
								</PieChart>
							</ChartContainer>
						</CardContent>
					</Card>
				</motion.div>
			</motion.section>
		</main>
	);
}
