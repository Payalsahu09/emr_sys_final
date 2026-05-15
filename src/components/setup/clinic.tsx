"use client";

import { useActionState } from "react";
import { saveClinicDetails } from "@/actions/setup/main";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type SetupActionState = {
	message: string;
	success: boolean;
	errors?: {
		[field: string]: string[] | undefined;
	};
};

type ClinicDetails = {
	id: number;
	doctorname: string;
	docqualification: string;
	hname: string;
	tagline: string;
	address: string;
	phone: string;
};

const initialState: SetupActionState = {
	message: "",
	success: false,
};

function FieldError({ message }: { message?: string }) {
	if (!message) {
		return null;
	}

	return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

export function ClinicSetup({ clinic }: { clinic: ClinicDetails | null }) {
	const [state, action, pending] = useActionState(saveClinicDetails, initialState);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Clinic Details</CardTitle>
				<CardDescription>
					Save your core clinic information. This can be used in prescriptions, bills, and reports.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form action={action} className="space-y-4">
					{clinic?.id ? <input type="hidden" name="id" value={clinic.id} /> : null}

					<div className="grid gap-4 md:grid-cols-2">
						<div>
							<Label htmlFor="doctorname">Doctor Name</Label>
							<Input id="doctorname" name="doctorname" defaultValue={clinic?.doctorname ?? ""} required />
							<FieldError message={state.errors?.doctorname?.[0]} />
						</div>

						<div>
							<Label htmlFor="docqualification">Qualification</Label>
							<Input
								id="docqualification"
								name="docqualification"
								defaultValue={clinic?.docqualification ?? ""}
								required
							/>
							<FieldError message={state.errors?.docqualification?.[0]} />
						</div>
					</div>

					<div className="grid gap-4 md:grid-cols-2">
						<div>
							<Label htmlFor="hname">Clinic/Hospital Name</Label>
							<Input id="hname" name="hname" defaultValue={clinic?.hname ?? ""} required />
							<FieldError message={state.errors?.hname?.[0]} />
						</div>

						<div>
							<Label htmlFor="phone">Phone</Label>
							<Input id="phone" name="phone" defaultValue={clinic?.phone ?? ""} required />
							<FieldError message={state.errors?.phone?.[0]} />
						</div>
					</div>

					<div>
						<Label htmlFor="tagline">Tagline</Label>
						<Input id="tagline" name="tagline" defaultValue={clinic?.tagline ?? ""} required />
						<FieldError message={state.errors?.tagline?.[0]} />
					</div>

					<div>
						<Label htmlFor="address">Address</Label>
						<Textarea id="address" name="address" rows={3} defaultValue={clinic?.address ?? ""} required />
						<FieldError message={state.errors?.address?.[0]} />
					</div>

					{state.message ? (
						<p className={state.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{state.message}</p>
					) : null}

					<Button type="submit" disabled={pending}>
						{pending ? "Saving..." : clinic ? "Update Clinic Details" : "Save Clinic Details"}
					</Button>
				</form>
			</CardContent>
		</Card>
	);
}
