import { motion } from "framer-motion";

// sidebar -> the page's own <Sidebar ... /> element (each role has a different one)
export default function DashboardShell({ sidebar, children }) {
  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-fixed p-3 sm:p-4"
      style={{
        backgroundImage:
          "linear-gradient(rgba(23, 24, 74, 0.72), rgba(23, 24, 74, 0.72)), url('/assets/magallanes-village.jpg')",
      }}
    >
      <div className="flex gap-3 sm:gap-4">
        {sidebar}

        <motion.main
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.25,
            ease: "easeOut",
          }}
          className="flex min-w-0 flex-1 flex-col gap-4 sm:gap-6"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}