pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  environment {
    REGISTRY   = 'ghcr.io'
    IMAGE_OWNER = 'OWNER'
    BACKEND_IMAGE  = "${REGISTRY}/${IMAGE_OWNER}/project-manager-backend"
    FRONTEND_IMAGE = "${REGISTRY}/${IMAGE_OWNER}/project-manager-frontend"
    KUBE_NAMESPACE = 'project-manager'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Build backend image') {
      steps {
        script {
          def tag = env.GIT_COMMIT.take(7)
          dir('backend') {
            sh """
              docker build -t ${BACKEND_IMAGE}:${tag} -t ${BACKEND_IMAGE}:latest .
            """
          }
        }
      }
    }

    stage('Build frontend image') {
      steps {
        script {
          def tag = env.GIT_COMMIT.take(7)
          dir('frontend') {
            sh """
              docker build -t ${FRONTEND_IMAGE}:${tag} -t ${FRONTEND_IMAGE}:latest .
            """
          }
        }
      }
    }

    stage('Push images') {
      steps {
        withCredentials([usernamePassword(
          credentialsId: 'ghcr-credentials',
          usernameVariable: 'REG_USER',
          passwordVariable: 'REG_PASS'
        )]) {
          script {
            def tag = env.GIT_COMMIT.take(7)
            sh """
              echo "\$REG_PASS" | docker login ${REGISTRY} -u "\$REG_USER" --password-stdin
              docker push ${BACKEND_IMAGE}:${tag}
              docker push ${BACKEND_IMAGE}:latest
              docker push ${FRONTEND_IMAGE}:${tag}
              docker push ${FRONTEND_IMAGE}:latest
            """
          }
        }
      }
    }

    stage('Deploy to Kubernetes') {
      steps {
        withCredentials([file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG')]) {
          script {
            def tag = env.GIT_COMMIT.take(7)
            sh """
              kubectl apply -f deploy/k8s/namespace.yaml
              kubectl apply -f deploy/k8s/configmap.yaml
              # Secrets must already exist (created once manually)
              kubectl apply -f deploy/k8s/postgres.yaml
              kubectl apply -f deploy/k8s/rustfs.yaml
              kubectl apply -f deploy/k8s/backend.yaml
              kubectl apply -f deploy/k8s/frontend.yaml
              kubectl apply -f deploy/k8s/ingress.yaml

              kubectl -n ${KUBE_NAMESPACE} set image deployment/backend \
                backend=${BACKEND_IMAGE}:${tag}
              kubectl -n ${KUBE_NAMESPACE} set image deployment/frontend \
                frontend=${FRONTEND_IMAGE}:${tag}

              kubectl -n ${KUBE_NAMESPACE} rollout status deployment/backend --timeout=180s
              kubectl -n ${KUBE_NAMESPACE} rollout status deployment/frontend --timeout=180s
            """
          }
        }
      }
    }
  }

  post {
    always {
      sh 'docker logout ghcr.io || true'
    }
  }
}
