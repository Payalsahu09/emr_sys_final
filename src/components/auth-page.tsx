'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Heart, Stethoscope, Activity, Shield, Users, Zap, Star, Sparkles, Pill, Thermometer, Syringe, Ambulance, Brain, Bone, Eye as EyeIcon, Wind } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import Image from 'next/image';

const GlassInputWrapper = ({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) => (
  <motion.div
    className="rounded-2xl border border-border bg-foreground/5 backdrop-blur-sm transition-all duration-300 focus-within:border-blue-400/70 focus-within:bg-blue-500/10 focus-within:shadow-lg focus-within:shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/10"
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.6, ease: "easeOut" }}
    whileHover={{
      scale: 1.02,
      boxShadow: "0 10px 25px rgba(59, 130, 246, 0.15)"
    }}
  >
    {children}
  </motion.div>
);

const AuthSeparator = () => {
	return (
		<motion.div
			className="flex w-full items-center justify-center py-4"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={{ delay: 0.4 }}
		>
			<div className="bg-gradient-to-r from-transparent via-border to-transparent h-px w-full" />
			<motion.div
				className="bg-white px-4 text-sm text-muted-foreground font-medium"
				initial={{ scale: 0 }}
				animate={{ scale: 1 }}
				transition={{ delay: 0.6, type: "spring", stiffness: 200 }}
			>
				Secure Login
			</motion.div>
			<div className="bg-gradient-to-r from-transparent via-border to-transparent h-px w-full" />
		</motion.div>
	);
};

const COLOR_MAP: Record<string, string> = {
  blue: "rgba(59, 130, 246, 0.4)",
  indigo: "rgba(79, 70, 229, 0.4)",
  purple: "rgba(165, 180, 252, 0.4)",
  red: "rgba(248, 113, 113, 0.4)",
  green: "rgba(34, 197, 94, 0.4)",
  yellow: "rgba(250, 204, 21, 0.4)",
  orange: "rgba(251, 146, 60, 0.4)",
  pink: "rgba(244, 114, 182, 0.4)",
};

const ICON_COLOR_MAP: Record<string, string> = {
  blue: "#60a5fa",
  indigo: "#818cf8",
  purple: "#c4b5fd",
  red: "#f87171",
  green: "#34d399",
  yellow: "#facc15",
  orange: "#fb923c",
  pink: "#f472b6",
};

// Enhanced Particle component
const Particle = ({ delay, color = "blue" }: { delay: number; color?: string }) => (
  <motion.div
    className="absolute w-1 h-1 rounded-full"
    style={{ backgroundColor: COLOR_MAP[color] ?? COLOR_MAP.blue }}
    animate={{
      y: [0, -120, 0],
      x: [0, Math.random() * 80 - 40, 0],
      opacity: [0, 0.8, 0],
      scale: [0.3, 1.2, 0.3],
    }}
    transition={{
      duration: 4 + Math.random() * 2,
      delay,
      repeat: Infinity,
      ease: "easeInOut",
    }}
  />
);

// Floating medical icons with enhanced animation
const FloatingIcon = ({ icon: Icon, delay, position, color = "blue" }: {
  icon: any;
  delay: number;
  position: { top: string; left: string };
  color?: string;
}) => (
  <motion.div
    className="absolute"
    style={{ ...position, color: ICON_COLOR_MAP[color] ?? ICON_COLOR_MAP.blue }}
    initial={{ opacity: 0, scale: 0 }}
    animate={{
      opacity: [0, 0.6, 0],
      scale: [0, 1.2, 0],
      rotate: [0, 15, -15, 0],
      y: [0, -30, 0],
    }}
    transition={{
      duration: 8,
      delay,
      repeat: Infinity,
      ease: "easeInOut",
    }}
  >
    <Icon size={28} />
  </motion.div>
);

// Loading spinner component
const LoadingSpinner = () => (
  <motion.div
    className="flex items-center justify-center space-x-2"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
  >
    <motion.div
      className="w-2 h-2 bg-white rounded-full"
      animate={{ scale: [1, 1.5, 1] }}
      transition={{ duration: 0.8, repeat: Infinity }}
    />
    <motion.div
      className="w-2 h-2 bg-white rounded-full"
      animate={{ scale: [1, 1.5, 1] }}
      transition={{ duration: 0.8, repeat: Infinity, delay: 0.2 }}
    />
    <motion.div
      className="w-2 h-2 bg-white rounded-full"
      animate={{ scale: [1, 1.5, 1] }}
      transition={{ duration: 0.8, repeat: Infinity, delay: 0.4 }}
    />
  </motion.div>
);

export function AuthPage() {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const router = useRouter();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [rememberMe, setRememberMe] = useState(false);
	const [mounted, setMounted] = useState(false);
	const [showForgotPassword, setShowForgotPassword] = useState(false);
	const [forgotEmail, setForgotEmail] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [forgotLoading, setForgotLoading] = useState(false);
	const [forgotError, setForgotError] = useState("");
	const [forgotSuccess, setForgotSuccess] = useState("");

	// Clear ALL state on mount — prevents stale errors from persisting
	useEffect(() => {
		setError("");
		setLoading(false);
		setForgotError("");
		setForgotSuccess("");
		setForgotLoading(false);
		setShowForgotPassword(false);
		setMounted(true);

		return () => {
			// Cleanup on unmount
			setError("");
			setForgotError("");
			setForgotSuccess("");
		};
	}, []);

	// Auto-clear error message after 5 seconds
	useEffect(() => {
		if (!error) return;
		const timer = setTimeout(() => setError(""), 5000);
		return () => clearTimeout(timer);
	}, [error]);

	// Auto-clear forgot password error after 5 seconds
	useEffect(() => {
		if (!forgotError) return;
		const timer = setTimeout(() => setForgotError(""), 5000);
		return () => clearTimeout(timer);
	}, [forgotError]);

	const handleSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setLoading(true);
		setError("");

		try {
			const response = await fetch("/api/v1/auth/login", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					email: email.trim(),
					password,
					rememberMe,
				}),
			});

			const data = await response.json();

			if (response.ok) {
				router.push("/dashboard");
			} else {
				setError(data.message || "Login failed");
			}
		} catch (error) {
			console.error("Login error:", error);
			setError("Network error. Please try again.");
		} finally {
			setLoading(false);
		}
	};

	const handleForgotPassword = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setForgotLoading(true);
		setForgotError("");
		setForgotSuccess("");

		try {
			const response = await fetch("/api/v1/auth/forgot-password", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					email: forgotEmail.trim(),
					newPassword,
				}),
			});

			const data = await response.json();

			if (response.ok) {
				setForgotSuccess("Password updated successfully! You can now log in with your new password.");
				setForgotEmail("");
				setNewPassword("");
			} else {
				setForgotError(data.message || "Failed to update password");
			}
		} catch (error) {
			console.error("Forgot password error:", error);
			setForgotError("Network error. Please try again.");
		} finally {
			setForgotLoading(false);
		}
	};

	const [showPassword, setShowPassword] = useState(false);

	// Generate enhanced particles
	const particles = useMemo(() => Array.from({ length: 30 }, (_, i) => ({
		id: i,
		delay: Math.random() * 6,
		left: `${Math.random() * 100}%`,
		top: `${Math.random() * 100}%`,
		color: ['blue', 'indigo', 'purple'][Math.floor(Math.random() * 3)],
	})), []);

	// Enhanced floating icons with more medical symbols
	const floatingIcons = [
		{ icon: Heart, delay: 0, position: { top: '12%', left: '6%' }, color: 'red' },
		{ icon: Stethoscope, delay: 1.5, position: { top: '68%', left: '90%' }, color: 'blue' },
		{ icon: Activity, delay: 3, position: { top: '32%', left: '2%' }, color: 'green' },
		{ icon: Shield, delay: 4.5, position: { top: '88%', left: '94%' }, color: 'purple' },
		{ icon: Users, delay: 6, position: { top: '22%', left: '82%' }, color: 'indigo' },
		{ icon: Zap, delay: 7.5, position: { top: '78%', left: '4%' }, color: 'yellow' },
		{ icon: Star, delay: 9, position: { top: '42%', left: '92%' }, color: 'orange' },
		{ icon: Sparkles, delay: 10.5, position: { top: '58%', left: '8%' }, color: 'pink' },
		{ icon: Pill, delay: 2, position: { top: '18%', left: '75%' }, color: 'purple' },
		{ icon: Thermometer, delay: 5, position: { top: '72%', left: '15%' }, color: 'red' },
		{ icon: Syringe, delay: 8, position: { top: '35%', left: '88%' }, color: 'blue' },
		{ icon: Ambulance, delay: 11, position: { top: '82%', left: '75%' }, color: 'green' },
		{ icon: Brain, delay: 3.5, position: { top: '52%', left: '95%' }, color: 'pink' },
		{ icon: Bone, delay: 6.5, position: { top: '8%', left: '45%' }, color: 'indigo' },
		{ icon: EyeIcon, delay: 9.5, position: { top: '92%', left: '35%' }, color: 'yellow' },
		{ icon: Wind, delay: 12, position: { top: '25%', left: '12%' }, color: 'orange' },
	];

	if (!mounted) {
		return null; // Prevent hydration mismatch
	}

	return (
		<main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 font-sans">
			{/* Enhanced animated background particles */}
			<div className="absolute inset-0 overflow-hidden">
				{particles.map((particle) => (
					<div key={particle.id} className="absolute" style={{ left: particle.left, top: particle.top }}>
						<Particle delay={particle.delay} color={particle.color} />
					</div>
				))}
			</div>

			{/* Enhanced floating medical icons */}
			{floatingIcons.map((item, index) => (
				<FloatingIcon key={index} {...item} />
			))}

			{/* Decorative medical stickers */}
			<motion.div
				className="absolute top-20 left-[15%] w-16 h-16 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20 flex items-center justify-center"
				animate={{ y: [0, -15, 0], rotate: [0, 5, -5, 0] }}
				transition={{ duration: 4, repeat: Infinity }}
			>
				<Heart className="w-8 h-8 text-red-400" />
			</motion.div>
			<motion.div
				className="absolute bottom-32 right-[20%] w-14 h-14 bg-white/10 backdrop-blur-sm rounded-full border border-white/20 flex items-center justify-center"
				animate={{ y: [0, 10, 0], scale: [1, 1.1, 1] }}
				transition={{ duration: 3, repeat: Infinity, delay: 1 }}
			>
				<Stethoscope className="w-6 h-6 text-blue-400" />
			</motion.div>
			<motion.div
				className="absolute top-[40%] left-[25%] w-12 h-12 bg-white/10 backdrop-blur-sm rounded-lg border border-white/20 flex items-center justify-center"
				animate={{ rotate: [0, 360], scale: [1, 1.2, 1] }}
				transition={{ duration: 6, repeat: Infinity, delay: 2 }}
			>
				<Pill className="w-5 h-5 text-purple-400" />
			</motion.div>
			<motion.div
				className="absolute top-[60%] right-[10%] w-14 h-14 bg-white/10 backdrop-blur-sm rounded-xl border border-white/20 flex items-center justify-center"
				animate={{ y: [0, -20, 0], rotate: [0, -10, 10, 0] }}
				transition={{ duration: 5, repeat: Infinity, delay: 0.5 }}
			>
				<Activity className="w-6 h-6 text-green-400" />
			</motion.div>
			<motion.div
				className="absolute top-[25%] right-[30%] w-12 h-12 bg-white/10 backdrop-blur-sm rounded-full border border-white/20 flex items-center justify-center"
				animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0.8, 0.5] }}
				transition={{ duration: 4, repeat: Infinity, delay: 1.5 }}
			>
				<Shield className="w-5 h-5 text-indigo-400" />
			</motion.div>

			<div className="relative z-10 min-h-screen lg:grid lg:grid-cols-2">
				{/* Left side - Enhanced Hero section */}
				<div className="relative hidden h-full flex-col bg-gradient-to-br from-blue-600 via-indigo-700 to-purple-800 p-10 lg:flex overflow-hidden">
					{/* Enhanced animated background pattern */}
					<div className="absolute inset-0 opacity-10">
						<div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent"></div>
						<div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.15)_1px,transparent_0)] bg-[length:24px_24px]"></div>
					</div>

					{/* Enhanced animated geometric shapes */}
					<motion.div
						className="absolute top-16 left-16 w-40 h-40 bg-gradient-to-r from-white/10 to-blue-300/20 rounded-full blur-sm"
						animate={{
							scale: [1, 1.3, 1],
							rotate: [0, 180, 360],
							borderRadius: ["50%", "30%", "50%"],
						}}
						transition={{
							duration: 10,
							repeat: Infinity,
							ease: "easeInOut",
						}}
					/>
					<motion.div
						className="absolute bottom-24 right-12 w-32 h-32 bg-gradient-to-r from-purple-300/20 to-pink-300/20 rounded-2xl blur-sm"
						animate={{
							scale: [1, 1.4, 1],
							rotate: [0, -180, -360],
							borderRadius: ["16px", "50%", "16px"],
						}}
						transition={{
							duration: 8,
							repeat: Infinity,
							ease: "easeInOut",
							delay: 2,
						}}
					/>
					<motion.div
						className="absolute top-1/2 left-1/3 w-24 h-24 bg-gradient-to-r from-indigo-300/20 to-cyan-300/20 rounded-lg blur-sm"
						animate={{
							scale: [1, 1.5, 1],
							rotate: [0, 360, 0],
							x: [0, 50, 0],
							y: [0, -30, 0],
						}}
						transition={{
							duration: 12,
							repeat: Infinity,
							ease: "easeInOut",
							delay: 4,
						}}
					/>

					{/* Enhanced brand section */}
					<motion.div
						className="relative z-10 flex items-center gap-4 mb-8"
						initial={{ opacity: 0, x: -50 }}
						animate={{ opacity: 1, x: 0 }}
						transition={{ delay: 0.3, type: "spring", stiffness: 100 }}
					>
						<motion.div
							className="w-14 h-14 bg-gradient-to-r from-white to-blue-100 rounded-2xl flex items-center justify-center shadow-lg"
							whileHover={{ scale: 1.1, rotate: 5 }}
							whileTap={{ scale: 0.95 }}
							animate={{
								boxShadow: [
									"0 0 0 0 rgba(255, 255, 255, 0.7)",
									"0 0 0 20px rgba(255, 255, 255, 0)",
								],
							}}
							transition={{
								boxShadow: {
									duration: 2,
									repeat: Infinity,
								},
							}}
						>
							<Heart className="w-7 h-7 text-blue-600" />
						</motion.div>
						<div>
							<h2 className="text-3xl font-bold text-white font-display">EMR Pro</h2>
							<p className="text-blue-100 font-medium">Next-Gen Healthcare Platform</p>
						</div>
					</motion.div>

					{/* Enhanced testimonial section */}
					<div className="relative z-10 mt-auto">
						<motion.blockquote
							className="space-y-6"
							initial={{ opacity: 0, y: 30 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: 0.6, type: "spring", stiffness: 80 }}
						>
							<motion.p
								className="text-xl text-white leading-relaxed font-medium"
								animate={{ textShadow: ["0 0 0px rgba(255,255,255,0)", "0 0 10px rgba(255,255,255,0.3)", "0 0 0px rgba(255,255,255,0)"] }}
								transition={{ duration: 3, repeat: Infinity }}
							>
								&ldquo;Transforming Healthcare with AI-Powered Medical Records&rdquo;
							</motion.p>
							<footer className="font-mono text-sm font-semibold text-blue-100">
								~ Future of Medical Technology
							</footer>
						</motion.blockquote>

						{/* Enhanced feature highlights */}
						<motion.div
							className="mt-10 grid grid-cols-2 gap-6"
							initial={{ opacity: 0, y: 20 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: 1, staggerChildren: 0.1 }}
						>
							{[
								{ icon: Activity, title: "Real-time Analytics", desc: "Live patient monitoring" },
								{ icon: Shield, title: "HIPAA Compliant", desc: "Enterprise security" },
								{ icon: Users, title: "Multi-user Access", desc: "Role-based permissions" },
								{ icon: Zap, title: "Lightning Fast", desc: "Optimized performance" },
							].map((feature, index) => (
								<motion.div
									key={index}
									className="bg-white/10 backdrop-blur-md rounded-xl p-5 border border-white/20 hover:bg-white/15 transition-all duration-300"
									initial={{ opacity: 0, scale: 0.8 }}
									animate={{ opacity: 1, scale: 1 }}
									transition={{ delay: 1.2 + index * 0.1 }}
									whileHover={{
										scale: 1.05,
										boxShadow: "0 10px 30px rgba(255, 255, 255, 0.1)",
									}}
								>
									<feature.icon className="w-8 h-8 text-white mb-3" />
									<h3 className="text-white font-semibold text-sm mb-1">{feature.title}</h3>
									<p className="text-blue-100 text-xs leading-relaxed">{feature.desc}</p>
								</motion.div>
							))}
						</motion.div>

						{/* EMR Healthcare Image - Gradient Placeholder */}
						<motion.div
							className="mt-12 relative"
							initial={{ opacity: 0, y: 30 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: 1.5 }}
						>
							<div className="relative rounded-2xl overflow-hidden shadow-2xl border border-white/20 h-64">
								<div className="w-full h-full bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 flex items-center justify-center">
									<div className="text-center">
										<Heart className="w-16 h-16 text-white/80 mx-auto mb-4" />
										<p className="text-white font-bold text-xl">EMR System</p>
										<p className="text-blue-200 text-sm">Digital Healthcare Platform</p>
									</div>
								</div>
								<div className="absolute inset-0 bg-gradient-to-t from-blue-900/60 via-transparent to-transparent" />
								<div className="absolute bottom-4 left-4 right-4">
									<p className="text-white font-semibold text-sm">Advanced Digital Healthcare</p>
									<p className="text-blue-200 text-xs">Streamlined patient management & records</p>
								</div>
							</div>
							{/* Floating stats cards */}
							<motion.div
								className="absolute -right-4 top-4 bg-white/20 backdrop-blur-md rounded-xl p-3 border border-white/30"
								animate={{ y: [0, -10, 0] }}
								transition={{ duration: 3, repeat: Infinity }}
							>
								<p className="text-white font-bold text-lg">10K+</p>
								<p className="text-blue-200 text-xs">Patients</p>
							</motion.div>
							<motion.div
								className="absolute -left-4 bottom-8 bg-white/20 backdrop-blur-md rounded-xl p-3 border border-white/30"
								animate={{ y: [0, 10, 0] }}
								transition={{ duration: 4, repeat: Infinity, delay: 1 }}
							>
								<p className="text-white font-bold text-lg">500+</p>
								<p className="text-blue-200 text-xs">Doctors</p>
							</motion.div>
						</motion.div>
					</div>
				</div>

				{/* Right side - Enhanced Login form */}
				<div className="relative flex min-h-screen flex-col justify-center px-6 py-12 sm:px-8 lg:px-12">
					{/* Enhanced animated background elements */}
					<div className="absolute inset-0 -z-10">
						<motion.div
							className="absolute top-16 right-16 w-80 h-80 bg-gradient-to-r from-blue-400/20 to-purple-400/20 rounded-full blur-3xl"
							animate={{
								scale: [1, 1.3, 1],
								opacity: [0.2, 0.5, 0.2],
								rotate: [0, 90, 0],
							}}
							transition={{
								duration: 6,
								repeat: Infinity,
								ease: "easeInOut",
							}}
						/>
						<motion.div
							className="absolute bottom-16 left-16 w-64 h-64 bg-gradient-to-r from-indigo-400/20 to-pink-400/20 rounded-full blur-3xl"
							animate={{
								scale: [1.2, 1, 1.2],
								opacity: [0.3, 0.6, 0.3],
								rotate: [0, -90, 0],
							}}
							transition={{
								duration: 7,
								repeat: Infinity,
								ease: "easeInOut",
								delay: 1,
							}}
						/>
						<motion.div
							className="absolute top-1/3 left-1/4 w-48 h-48 bg-gradient-to-r from-cyan-400/15 to-teal-400/15 rounded-full blur-2xl"
							animate={{
								scale: [0.8, 1.4, 0.8],
								opacity: [0.1, 0.4, 0.1],
								x: [0, 30, 0],
								y: [0, -20, 0],
							}}
							transition={{
								duration: 8,
								repeat: Infinity,
								ease: "easeInOut",
								delay: 2,
							}}
						/>
					</div>

					<div className="mx-auto w-full max-w-md space-y-8">
						{/* Enhanced Logo/Brand section */}
						<motion.div
							className="flex justify-center lg:hidden"
							initial={{ opacity: 0, scale: 0.5 }}
							animate={{ opacity: 1, scale: 1 }}
							transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
						>
							<div className="relative">
								<motion.div
									className="w-20 h-20 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl"
									whileHover={{ scale: 1.05, rotate: 5 }}
									whileTap={{ scale: 0.95 }}
									animate={{
										boxShadow: [
											"0 0 0 0 rgba(59, 130, 246, 0.7)",
											"0 0 0 20px rgba(59, 130, 246, 0)",
										],
									}}
									transition={{
										boxShadow: {
											duration: 2,
											repeat: Infinity,
										},
									}}
								>
									<Heart className="w-10 h-10 text-white" />
								</motion.div>
								<motion.div
									className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center border-2 border-white"
									animate={{
										scale: [1, 1.2, 1],
										boxShadow: ["0 0 0 0 rgba(34, 197, 94, 0.7)", "0 0 0 8px rgba(34, 197, 94, 0)"],
									}}
									transition={{
										duration: 2,
										repeat: Infinity,
										boxShadow: { duration: 2, repeat: Infinity },
									}}
								>
									<div className="w-2 h-2 bg-white rounded-full"></div>
								</motion.div>
							</div>
						</motion.div>

						{/* Enhanced welcome text */}
						<motion.div
							className="flex flex-col items-center gap-6 text-center"
							initial={{ opacity: 0, y: 30 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: 0.4, type: "spring", stiffness: 100 }}
						>
							{/* Logo Image */}
							<motion.div
								initial={{ scale: 0.8, opacity: 0 }}
								animate={{ scale: 1, opacity: 1 }}
								transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
								className="w-32 h-32"
							>
								<Image
									src="/logo.png"
									alt="EMR Logo"
									width={128}
									height={128}
									className="rounded-2xl shadow-lg w-full h-full object-cover"
								/>
							</motion.div>

							<motion.h1
								className="font-display text-5xl md:text-6xl font-bold leading-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent"
								animate={{
									backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
								}}
								transition={{
									duration: 4,
									repeat: Infinity,
									ease: "easeInOut",
								}}
							>
								Welcome to EMR System
							</motion.h1>
							<motion.p
								className="text-muted-foreground text-lg font-medium"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								transition={{ delay: 0.6 }}
							>
								Access your secure medical dashboard
							</motion.p>
						</motion.div>

						<AuthSeparator />

						{/* Enhanced login form */}
						<motion.form
							className="w-full space-y-6"
							onSubmit={handleSignIn}
							initial={{ opacity: 0, y: 20 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ delay: 0.7, type: "spring", stiffness: 80 }}
						>
							{/* Email field */}
							<motion.div
								initial={{ opacity: 0, x: -30 }}
								animate={{ opacity: 1, x: 0 }}
								transition={{ delay: 0.8, type: "spring", stiffness: 120 }}
							>
								<label className="text-sm font-semibold text-gray-700 mb-3 block font-medium">Email Address</label>
								<GlassInputWrapper delay={0.9}>
									<input
										name="email"
										type="email"
										value={email}
										onChange={(e) => { setEmail(e.target.value); setError(""); }}
										placeholder="doctor@hospital.com"
										className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none placeholder:text-gray-400"
										required
									/>
								</GlassInputWrapper>
							</motion.div>

							{/* Password field */}
							<motion.div
								initial={{ opacity: 0, x: -30 }}
								animate={{ opacity: 1, x: 0 }}
								transition={{ delay: 1.0, type: "spring", stiffness: 120 }}
							>
								<label className="text-sm font-semibold text-gray-700 mb-3 block font-medium">Password</label>
								<GlassInputWrapper delay={1.1}>
									<div className="relative">
										<input
											name="password"
											type={showPassword ? 'text' : 'password'}
											value={password}
											onChange={(e) => { setPassword(e.target.value); setError(""); }}
											placeholder="Enter your secure password"
											className="w-full bg-transparent text-sm p-4 pr-14 rounded-2xl focus:outline-none placeholder:text-gray-400"
											required
										/>
										<motion.button
											type="button"
											onClick={() => setShowPassword(!showPassword)}
											className="absolute inset-y-0 right-4 flex items-center"
											whileHover={{ scale: 1.1 }}
											whileTap={{ scale: 0.95 }}
											transition={{ type: "spring", stiffness: 400 }}
										>
											{showPassword ?
												<EyeOff className="w-5 h-5 text-muted-foreground hover:text-blue-500 transition-colors duration-200" /> :
												<Eye className="w-5 h-5 text-muted-foreground hover:text-blue-500 transition-colors duration-200" />
											}
										</motion.button>
									</div>
								</GlassInputWrapper>
							</motion.div>

							{/* Remember me and forgot password */}
							<motion.div
								className="flex items-center justify-between text-sm"
								initial={{ opacity: 0, y: 10 }}
								animate={{ opacity: 1, y: 0 }}
								transition={{ delay: 1.2 }}
							>
								<motion.label
									className="flex items-center gap-3 cursor-pointer group"
									whileHover={{ scale: 1.02 }}
								>
									<input
										type="checkbox"
										name="rememberMe"
										className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2 transition-colors"
										checked={rememberMe}
										onChange={(e) => setRememberMe(e.target.checked)}
									/>
									<span className="text-gray-700 group-hover:text-blue-600 transition-colors font-medium">Remember me</span>
								</motion.label>
								<Dialog open={showForgotPassword} onOpenChange={setShowForgotPassword}>
									<DialogTrigger asChild>
										<motion.a
											className="text-blue-600 hover:text-blue-800 font-semibold transition-colors duration-200 relative cursor-pointer"
											whileHover={{ scale: 1.05 }}
											whileTap={{ scale: 0.95 }}
											onClick={() => setShowForgotPassword(true)}
										>
											Forgot password?
											<motion.div
												className="absolute -bottom-1 left-0 right-0 h-0.5 bg-blue-600 rounded-full"
												initial={{ scaleX: 0 }}
												whileHover={{ scaleX: 1 }}
												transition={{ duration: 0.2 }}
											/>
										</motion.a>
									</DialogTrigger>
									<DialogContent className="sm:max-w-md">
										<DialogHeader>
											<DialogTitle>Reset Password</DialogTitle>
										</DialogHeader>
										<form onSubmit={handleForgotPassword} className="space-y-4">
											{forgotError && (
												<div className="text-red-600 text-sm bg-red-50 p-3 rounded-md">
													{forgotError}
												</div>
											)}
											{forgotSuccess && (
												<div className="text-green-600 text-sm bg-green-50 p-3 rounded-md">
													{forgotSuccess}
												</div>
											)}
											<div>
												<label className="block text-sm font-medium text-gray-700 mb-2">
													Email Address
												</label>
												<input
													type="email"
													value={forgotEmail}
													onChange={(e) => setForgotEmail(e.target.value)}
													className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
													placeholder="Enter your email"
													required
												/>
											</div>
											<div>
												<label className="block text-sm font-medium text-gray-700 mb-2">
													New Password
												</label>
												<input
													type="password"
													value={newPassword}
													onChange={(e) => setNewPassword(e.target.value)}
													className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
													placeholder="Enter new password"
													required
													minLength={6}
												/>
											</div>
											<Button
												type="submit"
												disabled={forgotLoading}
												className="w-full"
											>
												{forgotLoading ? "Updating..." : "Update Password"}
											</Button>
										</form>
									</DialogContent>
								</Dialog>
							</motion.div>

							{/* Submit button */}
							<motion.div
								initial={{ opacity: 0, y: 20 }}
								animate={{ opacity: 1, y: 0 }}
								transition={{ delay: 1.3, type: "spring", stiffness: 100 }}
							>
								<Button
									type="submit"
									className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white font-bold py-4 px-6 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 relative overflow-hidden group"
									disabled={loading}
								>
									<motion.div
										className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0"
										initial={{ x: "-100%" }}
										whileHover={{ x: "100%" }}
										transition={{ duration: 0.6 }}
									/>
									<div className="relative flex items-center justify-center gap-3">
										{loading ? (
											<LoadingSpinner />
										) : (
											<>
												<Zap className="w-5 h-5" />
												<span className="text-lg">Sign In Securely</span>
											</>
										)}
									</div>
								</Button>
							</motion.div>
						</motion.form>

						{/* Enhanced error message */}
						<AnimatePresence>
							{error && (
								<motion.div
									className="bg-red-50 border-2 border-red-200 text-red-700 px-6 py-4 rounded-2xl text-sm font-medium shadow-lg"
									initial={{ opacity: 0, scale: 0.9, y: -10 }}
									animate={{ opacity: 1, scale: 1, y: 0 }}
									exit={{ opacity: 0, scale: 0.9, y: -10 }}
									transition={{ type: "spring", stiffness: 300, damping: 25 }}
								>
									<div className="flex items-center gap-3">
										<Shield className="w-5 h-5 text-red-500" />
										<span>{error}</span>
									</div>
								</motion.div>
							)}
						</AnimatePresence>

						{/* Enhanced footer */}
						<motion.div
							className="text-center text-sm text-gray-500 mt-10 space-y-2"
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							transition={{ delay: 1.5 }}
						>
							<p className="font-medium">
								By signing in, you agree to our{' '}
								<motion.a
									href="#"
									className="text-blue-600 hover:text-blue-800 font-semibold transition-colors duration-200"
									whileHover={{ scale: 1.05 }}
								>
									Terms of Service
								</motion.a>
								{' '}and{' '}
								<motion.a
									href="#"
									className="text-blue-600 hover:text-blue-800 font-semibold transition-colors duration-200"
									whileHover={{ scale: 1.05 }}
								>
									Privacy Policy
								</motion.a>
							</p>
							<motion.div
								className="flex items-center justify-center gap-2 text-xs text-gray-400 mt-4"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								transition={{ delay: 1.7 }}
							>
								<Shield className="w-4 h-4" />
								<span>256-bit SSL Encrypted</span>
							</motion.div>
						</motion.div>
					</div>
				</div>
			</div>
		</main>
	);
}
