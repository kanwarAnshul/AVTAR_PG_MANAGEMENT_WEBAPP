import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import Text from './ui/AppText';

type Props = { fellFrom?: string | null; children: ReactNode };
type State = { hasError: boolean; error: Error | null };

/**
 * Catches unhandled JS errors in the subtree and shows a recoverable
 * fallback instead of a blank/crashed screen.
 */
class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by ErrorBoundary:', error, errorInfo);
  }

  private retry = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.setState({ hasError: false, error: null });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorEmoji}>⚠️</Text>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorMessage}>
            We hit an unexpected error. You can try again without losing your session.
          </Text>
          <Text style={styles.errorDetail} numberOfLines={4}>
            {this.props.fellFrom ? `at ${this.props.fellFrom}` : ''}
            {this.state.error?.message ? `\n${this.state.error.message}` : ''}
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={this.retry}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

/** Convenience wrapper used by layouts. */
export function ErrorBoundaryWrapper({ fellFrom, children }: { fellFrom: string; children: ReactNode }) {
  return <ErrorBoundary fellFrom={fellFrom}>{children}</ErrorBoundary>;
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F8FAFC',
  },
  errorEmoji: { fontSize: 40, marginBottom: 8 },
  errorTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    color: '#E11D48',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorMessage: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: '#64748B',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorDetail: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 20,
    textAlign: 'center',
    maxWidth: 360,
  },
  retryBtn: {
    backgroundColor: '#4F46E5',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
  },
});

export default ErrorBoundary;
