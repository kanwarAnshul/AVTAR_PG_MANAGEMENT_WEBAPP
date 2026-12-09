import React, { Component, ReactNode } from 'react';

// Error boundary class component
class ErrorBoundary extends Component<{ fellFrom: string | null }, { hasError: boolean; error: any; errorInfo: any }> {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI.
    return {
      hasError: true,
      error: error,
    };
  }

  componentDidCatch(error, errorInfo) {
    // You can also log the error to an error reporting service
    console.error('Error caught by ErrorBoundary:', error, errorInfo);
    // Optional: send to external service
    // if (__DEV__) {
    //   console.error('Error boundary caught:', { error, errorInfo });
    // }
  }

  render() {
    if (this.state.hasError) {
      // Render fallback UI
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorMessage}>We encountered an unexpected error. The app will try to recover.</Text>
          <Text style={styles.errorStack}>{this.state.fellFrom || 'Unknown origin'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => window.location.reload()}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // Otherwise render children normally
    return this.props.children;
  }
}

// Helper component to wrap screens with error boundary
function ErrorBoundaryWrapper({ fellFrom, children }: { fellFrom: string; children: ReactNode }) {
  return <ErrorBoundary fellFrom={fellFrom}>{children}</ErrorBoundary>;
}

// Styles for the error boundary
const styles = {
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F8FAFC',
  },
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
    marginBottom: 20,
    textAlign: 'center',
  },
  errorStack: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 20,
    textAlign: 'center',
    maxWidth: 300,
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
};

export default ErrorBoundary;
export { ErrorBoundaryWrapper };