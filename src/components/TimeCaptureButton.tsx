import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ToastAndroid,
  Modal,
  Pressable,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../hooks/useTheme";
import { Theme } from "../theme";
import { AnimatedPressable } from "./AnimatedPressable";
import { hexToRgba } from "../utils/color";

interface TimeCaptureButtonProps {
  label: string;
  value: string | null;
  onCapture: () => void;
  onClear?: () => void;
  onManualSet?: (time: string) => void;
  disabled?: boolean;
}

export function TimeCaptureButton({
  label,
  value,
  onCapture,
  onClear,
  onManualSet,
  disabled,
}: TimeCaptureButtonProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempTime, setTempTime] = useState(new Date());

  const showProtectedMessage = () => {
    if (Platform.OS === "android") {
      ToastAndroid.show("Segure para editar", ToastAndroid.SHORT);
    }
  };

  const handlePress = () => {
    if (disabled) return;

    // Se vazio, captura imediatamente
    if (!value) {
      onCapture();
      return;
    }

    // Se preenchido, mostra mensagem
    showProtectedMessage();
  };

  const handleLongPress = () => {
    if (disabled || !value) return;
    setShowOptionsModal(true);
  };

  const handleUpdateNow = () => {
    setShowOptionsModal(false);
    onCapture();
  };

  const handleEditManually = () => {
    setShowOptionsModal(false);

    // Parse do horário atual para inicializar o picker
    if (value) {
      const [hours, minutes] = value.split(":").map(Number);
      const now = new Date();
      now.setHours(hours, minutes, 0, 0);
      setTempTime(now);
    }

    setTimeout(() => setShowTimePicker(true), 300);
  };

  const handleClear = () => {
    setShowOptionsModal(false);
    if (onClear) {
      onClear();
    }
  };

  const handleTimeChange = (event: any, selectedTime?: Date) => {
    setShowTimePicker(Platform.OS === "ios");

    if (event.type === "set" && selectedTime && onManualSet) {
      const hours = selectedTime.getHours().toString().padStart(2, "0");
      const minutes = selectedTime.getMinutes().toString().padStart(2, "0");
      onManualSet(`${hours}:${minutes}`);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <AnimatedPressable
        style={[
          styles.button,
          value && styles.buttonFilled,
          disabled && styles.disabledButton,
        ]}
        onPress={handlePress}
        onLongPress={handleLongPress}
        delayLongPress={800}
        disabled={disabled}
        accessibilityLabel={`${label}: ${value || "não registrado"}`}
        accessibilityHint={value ? "Segure para editar" : "Registra o horário de agora"}
      >
        <Text
          style={[
            styles.buttonText,
            value && styles.buttonTextFilled,
            disabled && styles.disabledText,
          ]}
        >
          {value || (disabled ? "--:--" : "Capturar")}
        </Text>
        {value && !disabled && (
          <Text style={styles.hintText}>Segure para editar</Text>
        )}
      </AnimatedPressable>

      {/* Modal de Opções */}
      <Modal
        visible={showOptionsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowOptionsModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowOptionsModal(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalTimeDisplay}>
                <Text style={styles.modalTimeLabel}>Horário Atual</Text>
                <Text style={styles.modalTimeValue}>{value}</Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowOptionsModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
              >
                <Ionicons name="close" size={24} color={theme.colors.background} />
              </TouchableOpacity>
            </View>

            {/* Opções */}
            <View style={styles.optionsContainer}>
              <TouchableOpacity
                style={[styles.optionCard, styles.optionPrimary]}
                onPress={handleUpdateNow}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={styles.optionIconContainer}>
                  <Ionicons name="refresh" size={24} color={theme.colors.primary} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionTitle}>Atualizar para Agora</Text>
                  <Text style={styles.optionDescription}>
                    Captura o horário atual
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, styles.optionSecondary]}
                onPress={handleEditManually}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={styles.optionIconContainer}>
                  <Ionicons name="pencil" size={24} color={theme.colors.info} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionTitle}>Editar Manualmente</Text>
                  <Text style={styles.optionDescription}>
                    Escolher horário específico
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, styles.optionDanger]}
                onPress={handleClear}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={styles.optionIconContainer}>
                  <Ionicons name="trash-outline" size={24} color={theme.colors.danger} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, styles.optionTitleDanger]}>
                    Limpar Horário
                  </Text>
                  <Text style={styles.optionDescription}>
                    Remove o horário registrado
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, styles.optionCancel]}
                onPress={() => setShowOptionsModal(false)}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={styles.optionIconContainer}>
                  <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionTitle}>Cancelar</Text>
                  <Text style={styles.optionDescription}>
                    Fechar sem fazer alterações
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* DateTimePicker */}
      {showTimePicker && (
        <DateTimePicker
          value={tempTime}
          mode="time"
          is24Hour={true}
          display="default"
          onChange={handleTimeChange}
        />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    label: {
      ...theme.typography.label,
      color: theme.colors.textSecondary,
      marginBottom: theme.spacing.xs,
    },
    button: {
      backgroundColor: theme.colors.surface,
      padding: theme.spacing.md,
      borderRadius: theme.borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: "center",
      minHeight: 60,
      justifyContent: "center",
    },
    buttonFilled: {
      backgroundColor: theme.colors.primaryLight,
      borderColor: theme.colors.primary,
      borderWidth: 2,
    },
    disabledButton: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: 1,
    },
    buttonText: {
      ...theme.typography.body,
      color: theme.colors.primary,
      fontWeight: "bold",
    },
    buttonTextFilled: {
      fontSize: 20,
      color: theme.colors.primary,
    },
    disabledText: {
      color: theme.colors.text,
    },
    hintText: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
      marginTop: 4,
      textAlign: "center",
    },

    // Modal Styles
    modalOverlay: {
      flex: 1,
      backgroundColor: theme.colors.overlay,
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    modalContent: {
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.lg,
      width: "100%",
      maxWidth: 400,
      overflow: "hidden",
      ...theme.shadows.lg,
    },
    modalHeader: {
      backgroundColor: theme.colors.primary,
      padding: theme.spacing.lg,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    modalTimeDisplay: {
      flex: 1,
    },
    modalTimeLabel: {
      ...theme.typography.caption,
      color: theme.colors.background,
      marginBottom: 4,
    },
    modalTimeValue: {
      fontSize: 32,
      fontWeight: "bold",
      color: theme.colors.background,
      letterSpacing: 2,
    },
    closeButton: {
      width: theme.spacing.xxl,
      height: theme.spacing.xxl,
      justifyContent: "center",
      alignItems: "center",
    },
    optionsContainer: {
      padding: theme.spacing.lg,
    },
    optionCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: theme.spacing.md,
      borderRadius: theme.borderRadius.md,
      marginBottom: theme.spacing.md,
      borderWidth: 2,
      borderColor: "transparent",
    },
    optionPrimary: {
      backgroundColor: theme.colors.primaryLight,
      borderColor: hexToRgba(theme.colors.primary, 0.19),
    },
    optionSecondary: {
      backgroundColor: hexToRgba(theme.colors.info, 0.03),
      borderColor: hexToRgba(theme.colors.info, 0.19),
    },
    optionDanger: {
      backgroundColor: hexToRgba(theme.colors.danger, 0.03),
      borderColor: hexToRgba(theme.colors.danger, 0.19),
    },
    optionCancel: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      marginBottom: 0,
    },
    optionIconContainer: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.colors.surfaceElevated,
      justifyContent: "center",
      alignItems: "center",
      marginRight: theme.spacing.md,
    },
    optionTextContainer: {
      flex: 1,
    },
    optionTitle: {
      ...theme.typography.body,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: 2,
    },
    optionTitleDanger: {
      color: theme.colors.danger,
    },
    optionDescription: {
      ...theme.typography.caption,
      color: theme.colors.textSecondary,
    },
  });
