import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

const STORAGE_KEY = "agent-working-directory";

function getInitialDirectory() {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(STORAGE_KEY) ?? "";
}

export function useWorkingDirectory() {
  const [workingDirectory, setWorkingDirectory] = useState(getInitialDirectory);
  const [isSelecting, setIsSelecting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, workingDirectory);
  }, [workingDirectory]);

  const selectWorkingDirectory = async () => {
    if (!isTauri()) {
      setError("目录选择仅支持 Tauri 桌面端。");
      return;
    }

    setIsSelecting(true);
    setError("");

    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "选择当前工作目录",
      });

      if (typeof selected === "string") {
        setWorkingDirectory(selected);
      }
    } catch {
      setError("目录选择失败，请重试。");
    } finally {
      setIsSelecting(false);
    }
  };

  return {
    error,
    isSelecting,
    selectWorkingDirectory,
    workingDirectory,
  };
}
