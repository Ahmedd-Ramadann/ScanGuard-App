import React, { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { registerAccount } from "../../services/auth";
import { AppButton, Header, Notice, Page, s } from "../components/UI";
import { Input, type InputRef } from "../components/Details";

type Props = {
  onBack: () => void;
};

export function RegisterScreen({ onBack }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const pending = useRef(false);
  const emailRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);
  const confirmPasswordRef = useRef<InputRef>(null);

  async function submit() {
    if (pending.current) return;
    if (name.trim().length < 2) {
      setError("Enter your name.");
      return;
    }
    if (!email.trim().includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    pending.current = true;
    setSubmitting(true);
    setError("");

    try {
      const session = await registerAccount(name, email, password);
      if (!session) setConfirmationEmail(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the account. Try again.");
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  }

  if (confirmationEmail) {
    return (
      <Page header={<Header title="Confirm your email" onBack={onBack} />} footer={null}>
        <Notice
          title="Check your inbox"
          message={`If you receive a confirmation email at ${confirmationEmail}, open its link and then sign in.`}
        />
        <AppButton title="Back to sign in" onPress={onBack} />
      </Page>
    );
  }

  return (
    <SafeAreaView
      style={s.page}
      edges={["top", "right", "bottom", "left"]}
    >
      <KeyboardAvoidingView
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : Platform.OS === "android"
              ? "height"
              : undefined
        }
        style={{ flex: 1 }}
      >
        <Header title="Create account" onBack={onBack} />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 4,
            paddingBottom: 28,
            gap: 22,
          }}
        >
          <View style={{ gap: 8 }}>
            <Text accessibilityRole="header" style={s.title}>
              Start scanning safely.
            </Text>
          </View>

          <View style={s.card}>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Full name</Text>
              <Input
                label="Full name"
                value={name}
                onChangeText={setName}
                placeholder="Ahmed Ramadan"
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
              />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Email address</Text>
              <Input
                ref={emailRef}
                label="Email address"
                value={email}
                onChangeText={setEmail}
                placeholder="student@example.com"
                keyboardType="email-address"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Password</Text>
              <Input
                ref={passwordRef}
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="At least 6 characters"
                secureTextEntry
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
                onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Confirm password</Text>
              <Input
                ref={confirmPasswordRef}
                label="Confirm password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Enter the password again"
                secureTextEntry
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={submit}
              />
            </View>
            {error !== "" && (
              <Notice title="Check your details" message={error} tone="error" />
            )}
            <AppButton
              title="Create account"
              loading={submitting}
              onPress={submit}
            />
          </View>

          <View
            style={[
              s.row,
              { justifyContent: "center", flexWrap: "wrap", rowGap: 0 },
            ]}
          >
            <Text style={s.body}>Already have an account?</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              hitSlop={4}
              onPress={onBack}
              style={({ pressed }) => [
                s.textLink,
                pressed && { opacity: 0.65 },
              ]}
            >
              <Text style={s.textLinkText}>Sign in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
