"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	CheckCircle2,
	Clock3,
	Filter,
	PlayCircle,
	Search,
	Trash2,
	Users,
} from "lucide-react";
import {
	deleteQueueEntry,
} from "@/actions/opd/main";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type QueueStatus = "WAITING" | "IN_PROGRESS" | "COMPLETED";

export type QueueEntryView = {
	id: number;
	queueDate: string;
	tokenNumber: number;
	status: QueueStatus | string;
	complaint: string | null;
	notes: string | null;
	completedAt: string | null;
	createdAt: string;
	patient: {
		id: number;
		name: string;
		age: number;
		gender: string;
		phone: string | null;
		address: string | null;
	};
	createdBy: {
		name: string;
	};
};

export type QueueSummary = {
	total: number;
	waiting: number;
	inProgress: number;
	completed: number;
};

type QueueDashboardProps = {
	entries: QueueEntryView[];
	summary: QueueSummary;
	selectedStatus: string;
	search: string;
};

function statusStyles(status: string) {
	switch (status) {
		case "WAITING":
			return "bg-amber-100 text-amber-800";
		case "IN_PROGRESS":
			return "bg-sky-100 text-sky-800";
		case "COMPLETED":
			return "bg-emerald-100 text-emerald-800";
		default:
			return "bg-neutral-100 text-neutral-700";
	}
}

function formatTime(value: string | null) {
	if (!value) {
		return "-";
	}

	return new Intl.DateTimeFormat("en-IN", {
		hour: "2-digit",
		minute: "2-digit",
	}).format(new Date(value));
}

function formatDate(value: string) {
	return new Intl.DateTimeFormat("en-IN", {
		dateStyle: "medium",
		timeStyle: "short",
	}).format(new Date(value));
}

function buildAppointmentPrefillHref(entry: QueueEntryView) {
	const params = new URLSearchParams({
		prefill: "queue",
		patientId: String(entry.patient.id),
		patientName: entry.patient.name,
		patientAge: String(entry.patient.age),
		patientGender: entry.patient.gender,
		reason: entry.complaint ?? "",
	});

	if (entry.patient.phone) {
		params.set("patientPhone", entry.patient.phone);
	}

	if (entry.patient.address) {
		params.set("patientAddress", entry.patient.address);
	}

	return `/appointments?${params.toString()}`;
}

export function OpdQueueDashboard({ entries, summary, selectedStatus, search }: QueueDashboardProps) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const totalAwaiting = useMemo(() => entries.filter((entry) => entry.status === "WAITING").length, [entries]);

	const handleDeleteSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		const confirmed = window.confirm("Delete this queue entry? The patient record will remain.");

		if (!confirmed) {
			event.preventDefault();
		}
	};

	const announcePatient = (patientName: string, tokenNumber: number) => {
		if (typeof window === "undefined" || !("speechSynthesis" in window)) {
			return;
		}

		window.speechSynthesis.cancel();

		const utterance = new SpeechSynthesisUtterance(
			`Token number ${tokenNumber}. ${patientName}, please proceed to the OPD consultation room.`,
		);

		utterance.lang = "en-IN";
		utterance.rate = 0.92;
		utterance.pitch = 1;
		utterance.volume = 1;

		window.speechSynthesis.speak(utterance);

		try {
			const audioContext = new window.AudioContext();
			const oscillator = audioContext.createOscillator();
			const gainNode = audioContext.createGain();

			oscillator.type = "sine";
			oscillator.frequency.value = 880;
			gainNode.gain.value = 0.04;

			oscillator.connect(gainNode);
			gainNode.connect(audioContext.destination);
			oscillator.start();
			setTimeout(() => {
				oscillator.stop();
				audioContext.close().catch(() => {});
			}, 180);
		} catch {
			// Ignore audio fallback failures; speech synthesis is the primary announcement.
		}
	};

	const updateFilter = (name: string, value: string) => {
		const params = new URLSearchParams(searchParams.toString());

		if (value) {
			params.set(name, value);
		} else {
			params.delete(name);
		}

		router.push(`${pathname}?${params.toString()}`);
	};

	return (
		<div className="space-y-6">
			{/* <section className="grid gap-4 md:grid-cols-4">
				<StatCard icon={<Users className="size-4" />} label="Total" value={summary.total} />
				<StatCard icon={<Clock3 className="size-4" />} label="Waiting" value={summary.waiting} />
				<StatCard icon={<PlayCircle className="size-4" />} label="In Progress" value={summary.inProgress} />
				<StatCard icon={<CheckCircle2 className="size-4" />} label="Completed" value={summary.completed} />
			</section> */}

			<section className="rounded-2xl border border-neutral-200 bg-background p-4 shadow-sm md:p-6">
				<div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<p className="text-sm font-medium uppercase tracking-wide text-neutral-500">Queue Control</p>
						<h2 className="mt-1 text-2xl font-semibold text-neutral-900">Doctor OPD Queue</h2>
						<p className="mt-1 text-sm text-neutral-600">
							Manage today&apos;s registrations, call the next patient, mark checkout, or remove an entry.
						</p>
					</div>

					<div className="flex gap-2">
						<div className="rounded-xl bg-neutral-100 px-3 py-2 text-sm text-neutral-700">
							{summary.waiting} Waiting patients
						</div>
						<Button asChild variant="outline" className="border-neutral-300 bg-white">
							<Link href="/dashboard">Registration Desk</Link>
						</Button>
					</div>
				</div>

				<form className="mt-6 grid gap-3 rounded-2xl bg-neutral-50 p-4 md:grid-cols-[1fr_200px_auto]" method="get">
					<label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-3 py-2 shadow-sm">
						<Search className="size-4 text-neutral-400" />
						<input
							type="search"
							name="q"
							defaultValue={search}
							placeholder="Search by patient name, phone, or token"
							className="w-full bg-transparent text-sm outline-none"
						/>
					</label>

					<label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-3 py-2 shadow-sm">
						<Filter className="size-4 text-neutral-400" />
						<select
							name="status"
							defaultValue={selectedStatus}
							className="w-full bg-transparent text-sm outline-none"
							onChange={(event) => updateFilter("status", event.target.value)}
						>
							<option value="ALL">All statuses</option>
							<option value="WAITING">Waiting</option>
							<option value="IN_PROGRESS">In progress</option>
							<option value="COMPLETED">Completed</option>
						</select>
					</label>

					<div className="flex gap-2">
						<Button type="submit" className="w-full md:w-auto">
							Apply
						</Button>
						<Button asChild type="button" variant="outline" className="w-full border-neutral-300 md:w-auto">
							<Link href="/opd">Reset</Link>
						</Button>
					</div>
				</form>

				<div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200">
					<table className="min-w-full divide-y divide-neutral-200 text-sm">
						<thead className="bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
							<tr>
								<th className="px-4 py-3">Token</th>
								<th className="px-4 py-3">Patient</th>
								<th className="px-4 py-3">Complaint</th>
								<th className="px-4 py-3">Status</th>
								<th className="px-4 py-3">Times</th>
								<th className="px-4 py-3 text-right">Actions</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-neutral-200 bg-white">
							{entries.map((entry) => (
								<tr key={entry.id} className="align-top">
									<td className="px-4 py-4 font-semibold text-neutral-900">#{entry.tokenNumber}</td>
									<td className="px-4 py-4">
										<div className="space-y-1">
											<p className="font-medium text-neutral-900">{entry.patient.name}</p>
											<p className="text-xs text-neutral-500">
												{entry.patient.age} years, {entry.patient.gender}
												{entry.patient.phone ? ` • ${entry.patient.phone}` : ""}
											</p>
											<p className="text-xs text-neutral-500">Created by {entry.createdBy.name}</p>
										</div>
									</td>
									<td className="px-4 py-4 text-neutral-700">
										<div className="space-y-1">
											<p>{entry.complaint || "-"}</p>
											<p className="text-xs text-neutral-500">{entry.notes || ""}</p>
										</div>
									</td>
									<td className="px-4 py-4">
										<span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles(entry.status)}`}>
											{entry.status.replace("_", " ")}
										</span>
									</td>
									<td className="px-4 py-4 text-xs text-neutral-500">
										<p>Registered: {formatTime(entry.createdAt)}</p>
										<p>Queue date: {formatDate(entry.queueDate)}</p>
										<p>Checked out: {formatTime(entry.completedAt)}</p>
									</td>
									<td className="px-4 py-4">
										<div className="flex items-center justify-end gap-2 whitespace-nowrap">
											<Tooltip>
												<TooltipTrigger asChild>
													<Button asChild type="button" variant="outline" className="h-9 w-9 border-neutral-300 bg-white p-0" aria-label="Patient Details">
														<Link href={`/opd/${entry.patient.id}`}>
															<Users className="size-4" />
														</Link>
													</Button>
												</TooltipTrigger>
												<TooltipContent side="top" sideOffset={8} className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium">
													Patient Details
												</TooltipContent>
											</Tooltip>

											{entry.status === "WAITING" ? (
												<Tooltip>
													<TooltipTrigger asChild>
														<Button
															type="button"
															variant="outline"
															className="h-9 w-9 border-sky-300 p-0 text-sky-700 hover:bg-sky-50"
															aria-label="Call Next"
															onClick={() => announcePatient(entry.patient.name, entry.tokenNumber)}
														>
															<PlayCircle className="size-4" />
														</Button>
													</TooltipTrigger>
													<TooltipContent side="top" sideOffset={8} className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium">
														Call Next
													</TooltipContent>
												</Tooltip>
											) : null}

											{entry.status !== "COMPLETED" ? (
												<Tooltip>
													<TooltipTrigger asChild>
														<Button asChild type="button" className="h-9 w-9 bg-emerald-600 p-0 text-white hover:bg-emerald-700" aria-label="Open Visit Form">
															<Link href={`/opd/${entry.patient.id}`}>
																<CheckCircle2 className="size-4" />
															</Link>
														</Button>
													</TooltipTrigger>
													<TooltipContent side="top" sideOffset={8} className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium">
														Open Visit Form
													</TooltipContent>
												</Tooltip>
											) : null}

											{entry.status !== "COMPLETED" ? (
												<Tooltip>
													<TooltipTrigger asChild>
														<Button asChild type="button" variant="outline" className="h-9 w-9 border-violet-300 p-0 text-violet-700 hover:bg-violet-50" aria-label="Book Appointment">
															<Link href={buildAppointmentPrefillHref(entry)}>
																<Clock3 className="size-4" />
															</Link>
														</Button>
													</TooltipTrigger>
													<TooltipContent side="top" sideOffset={8} className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium">
														Book Appointment
													</TooltipContent>
												</Tooltip>
											) : null}

											<form action={deleteQueueEntry} onSubmit={handleDeleteSubmit}>
												<input type="hidden" name="queueEntryId" value={entry.id} />
												<Tooltip>
													<TooltipTrigger asChild>
														<Button type="submit" variant="destructive" className="h-9 w-9 bg-red-600 p-0 text-white hover:bg-red-700" aria-label="Delete">
															<Trash2 className="size-4" />
														</Button>
													</TooltipTrigger>
													<TooltipContent side="top" sideOffset={8} className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium">
														Delete Entry
													</TooltipContent>
												</Tooltip>
											</form>
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>

					{entries.length === 0 ? (
						<div className="border-t border-neutral-200 bg-neutral-50 px-4 py-10 text-center">
							<p className="text-sm font-medium text-neutral-900">No queue entries match your filters.</p>
							<p className="mt-1 text-sm text-neutral-500">
								{totalAwaiting > 0 ? "Try clearing the filter to see other entries." : "The queue is empty for today."}
							</p>
						</div>
					) : null}
				</div>
			</section>
		</div>
	);
}
