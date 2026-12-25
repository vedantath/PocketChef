import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { Snackbar } from "react-native-paper";
import { supabase } from "../lib/supabase";

import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Recipe } from "../types/recipe";


type SavedStackParamList = {
  SavedList: undefined;
  RecipeDetail: { recipe: Recipe };
};

type Props = NativeStackScreenProps<SavedStackParamList, "SavedList">;

export const SavedRecipesTab: React.FC<Props> = ({ navigation }) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [isFocused, setIsFocused] = useState(true);

  const [snack, setSnack] = useState({ visible: false, msg: '' });
  const showSnack = (msg: string) => setSnack({ visible: true, msg });


  const fetchRecipes = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      setNeedsLogin(false);

      // Ensure user is logged in
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) {
        console.error(sessionError);
        if (showLoader) Alert.alert("Error", sessionError.message);
        setLoading(false);
        return;
      }

      if (!sessionData.session) {
        setNeedsLogin(true);
        setRecipes([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("recipes")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error(error);
        if (showLoader) Alert.alert("Error loading recipes", error.message);
        setLoading(false);
        return;
      }

      setRecipes((data || []) as Recipe[]);
    } 
    catch (err: any) {
      console.error(err);
      if (showLoader) Alert.alert("Error", err.message || "Unknown error");
    } 
    finally {
      if (showLoader) setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      fetchRecipes();
      return () => setIsFocused(false);
    }, [])
  );

  // Poll for updates when screen is focused
  useEffect(() => {
    if (!isFocused) return;

    const interval = setInterval(() => {
      fetchRecipes(false); // Fetch without showing loader
    }, 2000); // Check every 2 seconds

    return () => clearInterval(interval);
  }, [isFocused]);

  const handleDelete = async (id?: string) => {
    if (!id) return;

    try {
      const { error } = await supabase.from("recipes").delete().eq("id", id);
      if (error) {
        console.error(error);
        Alert.alert("Error deleting recipe", error.message);
        return;
      }

      setRecipes((prev) => prev.filter((r) => r.id !== id));
      showSnack('Deleted');
    } 
    catch (err: any) {
      console.error(err);
      Alert.alert("Error", err.message || "Unknown error");
    }
  };

  const renderRightActions = (id?: string) => (
    <TouchableOpacity
      style={styles.deleteButton}
      onPress={() => handleDelete(id)}
    >
      <Text style={styles.deleteText}>Delete</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <GestureHandlerRootView style={styles.center}>
        <ActivityIndicator />
        <Text style={{ marginTop: 8 }}>Loading recipes...</Text>
      </GestureHandlerRootView>
    );
  }

  if (needsLogin) {
    return (
      <GestureHandlerRootView style={styles.center}>
        <Text style={{ textAlign: "center", marginBottom: 12 }}>
          You must be logged in to view saved recipes.
        </Text>
        <Text style={{ textAlign: "center" }}>
          Go to the <Text style={{ fontWeight: "bold" }}>Home</Text> tab to log
          in or sign up.
        </Text>
      </GestureHandlerRootView>
    );
  }

  if (recipes.length === 0) {
    return (
      <GestureHandlerRootView style={styles.center}>
        <Text style={{ marginBottom: 8 }}>No saved recipes yet.</Text>
        <Text style={{ textAlign: "center" }}>
          Generate a recipe on the{" "}
          <Text style={{ fontWeight: "bold" }}>Home</Text> tab and save it.
        </Text>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id || Math.random().toString()}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <Swipeable renderRightActions={() => renderRightActions(item.id)}>
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate("RecipeDetail", { recipe: item })
              }
            >
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>
                {item.meal_type || "Meal"} • {item.est_time_minutes ?? "?"} min
                • {item.servings ?? "?"} servings
              </Text>
            </TouchableOpacity>
          </Swipeable>
        )}
      />
      <Snackbar
        visible={snack.visible}
        onDismiss={() => setSnack({ visible: false, msg: '' })}
        duration={1800}
      >
        {snack.msg}
      </Snackbar>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: { /* BACKGROUND COLOR */
    flex: 1,
    backgroundColor: "#fff",
  },
  center: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ddd",
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 4,
  },
  meta: {
    color: "#666",
  },
  deleteButton: {
    backgroundColor: "#e11d48", // red-ish
    justifyContent: "center",
    alignItems: "center",
    width: 80,
    borderRadius: 10,
    marginLeft: 8,
  },
  deleteText: {
    color: "#fff",
    fontWeight: "bold",
  },
});
