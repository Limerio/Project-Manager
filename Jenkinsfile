pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  environment {
    KUBE_NAMESPACE = 'project-manager'
    REGISTRY    = 'ghcr.io'
    IMAGE_OWNER = 'Vrylyth'
    BACKEND_IMAGE  = "${REGISTRY}/${IMAGE_OWNER}/project-manager-backend"
    FRONTEND_IMAGE = "${REGISTRY}/${IMAGE_OWNER}/project-manager-frontend"
    SECRETS_FILE   = '/root/secrets/${KUBE_NAMESPACE}.yaml'

    DEPLOY_REPO    = 'https://github.com/Vrylyth/Deploy.git'
    DEPLOY_BRANCH  = 'main'
    DEPLOY_DIR     = 'deploy-repo'
    K8S_DIR        = '${KUBE_NAMESPACE}/k8s'
  }

  stages {
    stage('Checkout app') {
      steps {
        checkout scm
      }
    }

    stage('Checkout deploy manifests') {
      steps {
        dir(env.DEPLOY_DIR) {
          checkout([
            $class: 'GitSCM',
            branches: [[name: "*/${env.DEPLOY_BRANCH}"]],
            userRemoteConfigs: [[
              url: env.DEPLOY_REPO,
              credentialsId: 'github-credentials'
            ]]
          ])
        }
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
              test -f "${SECRETS_FILE}"
              test -d "${DEPLOY_DIR}/${K8S_DIR}"

              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/namespace.yaml
              kubectl apply -f "${SECRETS_FILE}"
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/configmap.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/postgres.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/rustfs.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/backend.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/frontend.yaml
              kubectl apply -f ${DEPLOY_DIR}/${K8S_DIR}/ingress.yaml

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
