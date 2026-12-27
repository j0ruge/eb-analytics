import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { professorService } from "../services/professorService";
import { Professor } from "../types/professor";
import { useTheme } from "../hooks/useTheme";
import { Theme } from "../theme";

interface ProfessorPickerProps {
  label: string;
  selectedProfessorId: string | null;
  onSelect: (professorId: string) => void;
  disabled?: boolean;
}

export function ProfessorPicker({
  label,
  selectedProfessorId,
  onSelect,
  disabled,
}: ProfessorPickerProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const router = useRouter();

  // Recarrega lista quando a tela volta ao foco
  useFocusEffect(
    React.useCallback(() => {
      loadProfessors();
    }, []),
  );

  async function loadProfessors() {
    try {
      setLoading(true);
      const data = await professorService.getAllProfessors();
      setProfessors(data);
    } catch (error) {
      console.error("Error loading professors:", error);
    } finally {
      setLoading(false);
    }
  }

  function handlePress() {
    if (disabled) return;

    if (professors.length === 0) {
      Alert.alert(
        "Nenhum professor cadastrado",
        "Cadastre um professor primeiro.",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Cadastrar Professor",
            onPress: () => router.push("/professors/new" as any),
          },
        ],
      );
      return;
    }

    setShowPicker(!showPicker);
  }

  function handleSelect(professor: Professor) {
    onSelect(professor.id);
    setShowPicker(false);
  }

  const selectedProfessor = professors.find(
    (p) => p.id === selectedProfessorId,
  );

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      <TouchableOpacity
        style={styles.selector}
        onPress={handlePress}
        disabled={disabled || loading}
        accessibilityRole="button"
      >
        <Text
          style={[
            styles.selectorText,
            !selectedProfessor && styles.placeholder,
          ]}
        >
          {loading
            ? "Carregando..."
            : selectedProfessor?.name || "Selecione o professor"}
        </Text>
        {!disabled && (
          <Ionicons
            name={showPicker ? "chevron-up" : "chevron-down"}
            size={20}
            color={theme.colors.textSecondary}
          />
        )}
      </TouchableOpacity>

      {showPicker && (
        <View style={styles.pickerContainer}>
          <ScrollView
            style={styles.pickerScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {professors.map((professor) => (
              <TouchableOpacity
                key={professor.id}
                style={[
                  styles.pickerItem,
                  professor.id === selectedProfessorId &&
                    styles.pickerItemSelected,
                ]}
                onPress={() => handleSelect(professor)}
              >
                <Text
                  style={[
                    styles.pickerItemText,
                    professor.id === selectedProfessorId &&
                      styles.pickerItemTextSelected,
                  ]}
                >
                  {professor.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      marginBottom: theme.spacing.md,
    },
    label: {
      ...theme.typography.label,
      color: theme.colors.text,
      marginBottom: theme.spacing.xs,
    },
    selector: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      minHeight: 56,
      borderWidth: 1,
      borderColor: theme.colors.border,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    selectorText: {
      ...theme.typography.body,
      color: theme.colors.text,
      flex: 1,
    },
    placeholder: {
      color: theme.colors.textSecondary,
    },
    pickerContainer: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      marginTop: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: "hidden",
    },
    pickerScroll: {
      maxHeight: 200,
    },
    pickerItem: {
      padding: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    pickerItemSelected: {
      backgroundColor: theme.colors.primary,
    },
    pickerItemText: {
      ...theme.typography.body,
      color: theme.colors.text,
    },
    pickerItemTextSelected: {
      color: theme.colors.background,
    },
  });
